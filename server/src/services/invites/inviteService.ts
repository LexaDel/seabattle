import type { BattleInviteSyncResult, BattleInviteView, RoomView } from '@seabattle/game-protocol';

import { ERROR_CODES, INVITE_EVENTS } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { PresenceService } from '../presence/index.js';

import { logger } from '../../logger.js';
import { prisma as defaultPrisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { createRateLimitCheck } from '../../utils/rateLimiter.js';
import { defaultPresenceService } from '../presence/index.js';
import { EMAIL_VERIFICATION_REQUIRED_MESSAGE } from '../user/user.service.js';
import {
  BATTLE_INVITE_CLEANUP_INTERVAL_MS,
  BATTLE_INVITE_RETENTION_MS,
  BATTLE_INVITE_TTL_MS,
  INVITE_ACTION_RATE_LIMIT,
  INVITE_PAIR_SEND_RATE_LIMIT,
  INVITE_SEND_RATE_LIMIT,
  INVITE_SYNC_RATE_LIMIT,
} from './constants.js';
import { KeyedMutex } from './inviteLocks.js';
import { toBattleInviteView } from './inviteMappers.js';
import { inviteWithPartiesSelect, type InviteWithPartiesRecord } from './inviteSelect.js';

export type EnterRoomMode = 'join' | 'reconnect';
export type EnterRoomHandler = (roomCode: string, mode: EnterRoomMode) => Promise<RoomView>;
export type RollbackJoinHandler = (roomCode: string) => Promise<void>;
export type InviteEmitter = (userId: string, event: string, payload: unknown) => void;

export interface InviteServiceOptions {
  client?: PrismaClient;
  presenceService?: PresenceService;
  emitToUser?: InviteEmitter;
  ttlMs?: number;
  nowMs?: () => number;
  pairSendRateLimit?: { windowMs: number; max: number };
  cleanupIntervalMs?: number;
  terminalRetentionMs?: number;
}

export function normalizeUserPairForInvite(a: string, b: string): { userLowId: string; userHighId: string } {
  return a < b ? { userLowId: a, userHighId: b } : { userLowId: b, userHighId: a };
}

export function normalizeRoomCodeForInvite(roomCode: string): string {
  if (typeof roomCode !== 'string' || roomCode.trim().length === 0) {
    throw new ApiError('Room code is required', 400, ERROR_CODES.VALIDATION_ERROR);
  }
  return roomCode.trim().toUpperCase();
}

export class InviteService {
  private readonly client: PrismaClient;
  private readonly presenceService: PresenceService;
  private emitToUser: InviteEmitter;
  private readonly ttlMs: number;
  private readonly nowMs: () => number;
  private readonly locks = new KeyedMutex();
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private cleanupTimer: NodeJS.Timeout | null = null;
  private readonly checkSendLimit = createRateLimitCheck(INVITE_SEND_RATE_LIMIT);
  private readonly checkPairSendLimit: (key: string) => boolean;
  private readonly checkActionLimit = createRateLimitCheck(INVITE_ACTION_RATE_LIMIT);
  private readonly checkSyncLimit = createRateLimitCheck(INVITE_SYNC_RATE_LIMIT);
  private readonly cleanupIntervalMs: number;
  private readonly terminalRetentionMs: number;
  private stopped = false;

  constructor(options: InviteServiceOptions = {}) {
    this.client = options.client ?? defaultPrisma;
    this.presenceService = options.presenceService ?? defaultPresenceService;
    this.emitToUser = options.emitToUser ?? (() => {});
    this.ttlMs = options.ttlMs ?? BATTLE_INVITE_TTL_MS;
    this.nowMs = options.nowMs ?? (() => Date.now());
    this.checkPairSendLimit = createRateLimitCheck(options.pairSendRateLimit ?? INVITE_PAIR_SEND_RATE_LIMIT);
    this.cleanupIntervalMs = options.cleanupIntervalMs ?? BATTLE_INVITE_CLEANUP_INTERVAL_MS;
    this.terminalRetentionMs = options.terminalRetentionMs ?? BATTLE_INVITE_RETENTION_MS;
  }

  async start(): Promise<void> {
    if (this.stopped) {
      return;
    }

    try {
      const pending = await this.client.battleInvite.findMany({
        where: { status: 'PENDING' },
        select: { id: true, expiresAt: true },
      });
      const now = this.nowMs();

      for (const item of pending) {
        if (item.expiresAt.getTime() <= now) {
          await this.expireOne(item.id);
        } else {
          this.scheduleExpiry(item);
        }
      }
    } catch (error) {
      logger.error('Failed to restore pending battle invite timers', {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    if (!this.stopped && !this.cleanupTimer) {
      this.cleanupTimer = setInterval(() => {
        void this.cleanupExpired().catch((error: unknown) => {
          logger.error('Failed to clean up battle invites', {
            error: error instanceof Error ? error.message : String(error),
          });
        });
      }, this.cleanupIntervalMs);
      this.cleanupTimer.unref?.();
    }
  }

  stop(): void {
    this.stopped = true;

    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.emitToUser = () => {};
  }

  // Sweeps overdue PENDING rows through normal EXPIRED transitions (with push) and deletes old terminal rows.
  async cleanupExpired(): Promise<{ expiredCount: number; deletedCount: number }> {
    if (this.stopped) {
      return { expiredCount: 0, deletedCount: 0 };
    }

    const now = this.nowMs();
    const overdue = await this.client.battleInvite.findMany({
      where: { status: 'PENDING', expiresAt: { lte: new Date(now) } },
      select: { id: true },
    });
    let expiredCount = 0;
    for (const item of overdue) {
      await this.expireOne(item.id);
      expiredCount += 1;
    }

    // Terminal rows are kept for a bounded audit/idempotency window; expiresAt uses the existing TTL index.
    const retentionCutoff = new Date(now - this.terminalRetentionMs);
    const deleted = await this.client.battleInvite.deleteMany({
      where: {
        status: { in: ['ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED'] },
        expiresAt: { lt: retentionCutoff },
      },
    });

    return { expiredCount, deletedCount: deleted.count };
  }

  async sendInvite(
    initiatorId: string,
    roomCodeInput: string,
    inviteeId: string,
  ): Promise<{ invite: BattleInviteView; created: boolean }> {
    this.assertSendAllowed(initiatorId);

    const roomCode = normalizeRoomCodeForInvite(roomCodeInput);
    if (inviteeId === initiatorId) {
      throw new ApiError('You cannot invite yourself', 409, ERROR_CODES.FRIEND_SELF_REQUEST);
    }

    const now = this.nowMs();
    const [game, inviteeUser] = await Promise.all([
      this.client.game.findUnique({
        where: { roomCode },
        select: { id: true, roomCode: true, player1Id: true, player2Id: true, status: true, expiresAt: true },
      }),
      this.client.user.findUnique({
        where: { id: inviteeId },
        select: { id: true, emailVerifiedAt: true, presenceMode: true },
      }),
    ]);

    if (!game) {
      throw new ApiError('Room not found', 404, ERROR_CODES.NOT_FOUND);
    }
    if (game.player1Id !== initiatorId) {
      throw new ApiError('Only the room host can send invites', 403, ERROR_CODES.FORBIDDEN);
    }
    if (game.status !== 'PENDING') {
      throw new ApiError('Room is not accepting invites', 409, ERROR_CODES.INVITE_ROOM_UNAVAILABLE);
    }
    if (game.expiresAt && game.expiresAt.getTime() <= now) {
      throw new ApiError('Room has expired', 409, ERROR_CODES.INVITE_ROOM_UNAVAILABLE);
    }
    if (game.player2Id !== null) {
      throw new ApiError('Room is full', 409, ERROR_CODES.INVITE_ROOM_UNAVAILABLE);
    }
    if (!inviteeUser) {
      throw new ApiError('User not found', 404, ERROR_CODES.USER_NOT_FOUND);
    }
    if (!inviteeUser.emailVerifiedAt) {
      throw new ApiError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, 403, ERROR_CODES.EMAIL_NOT_VERIFIED);
    }

    const pair = normalizeUserPairForInvite(initiatorId, inviteeId);
    const friendship = await this.client.friendship.findUnique({
      where: { userLowId_userHighId: pair },
      select: { id: true },
    });
    if (!friendship) {
      throw new ApiError('You can only invite friends', 403, ERROR_CODES.NOT_FRIENDS);
    }

    const friendVisibleOnline = inviteeUser.presenceMode !== 'INVISIBLE' && this.presenceService.isPresent(inviteeId);
    if (!friendVisibleOnline) {
      throw new ApiError('Friend is offline', 409, ERROR_CODES.FRIEND_OFFLINE);
    }

    return this.locks.runExclusive(`send:${initiatorId}:${inviteeId}`, async () => {
      const notifications: Array<() => void> = [];
      let timerToSchedule: { id: string; expiresAt: Date } | null = null;
      let expiredTimerToClear: string | null = null;

      const outcome = await this.client.$transaction(async (tx) => {
        const nowInner = this.nowMs();
        const existing = await tx.battleInvite.findFirst({
          where: { initiatorId, inviteeId, status: 'PENDING' },
          select: inviteWithPartiesSelect,
        });

        if (existing && existing.expiresAt.getTime() > nowInner) {
          return { result: { invite: toBattleInviteView(existing), created: false } as const };
        }

        // Pair rate limit applies only to newly created invites; idempotent repeats above stay free.
        this.assertPairSendAllowed(initiatorId, inviteeId);

        if (existing) {
          await tx.battleInvite.updateMany({
            where: { id: existing.id, status: 'PENDING' },
            data: { status: 'EXPIRED', respondedAt: new Date(nowInner), version: { increment: 1 } },
          });
          expiredTimerToClear = existing.id;
          const expiredView: BattleInviteView = {
            ...toBattleInviteView(existing),
            status: 'EXPIRED',
            respondedAt: new Date(nowInner).toISOString(),
            version: existing.version + 1,
          };
          notifications.push(() => this.emitInviteUpdatedToBoth(existing.initiatorId, existing.inviteeId, expiredView));
        }

        const baseExpiresMs = nowInner + this.ttlMs;
        const roomExpiresMs = game.expiresAt ? game.expiresAt.getTime() : baseExpiresMs;
        const expiresAt = new Date(Math.min(baseExpiresMs, roomExpiresMs));

        const created = await tx.battleInvite.create({
          data: {
            initiatorId,
            inviteeId,
            gameId: game.id,
            status: 'PENDING',
            expiresAt,
          },
          select: inviteWithPartiesSelect,
        });

        const view = toBattleInviteView(created);
        timerToSchedule = { id: created.id, expiresAt: created.expiresAt };
        notifications.push(() => {
          this.safeEmit(view.invitee.userId, INVITE_EVENTS.NEW, { invite: view });
        });

        return { result: { invite: view, created: true } as const };
      });

      // Notifications run only after transaction commit.
      if (expiredTimerToClear) {
        this.clearExpiryTimer(expiredTimerToClear);
      }
      for (const notify of notifications) {
        notify();
      }
      if (timerToSchedule) {
        this.scheduleExpiry(timerToSchedule);
      }

      return outcome.result;
    });
  }

  async acceptInvite(
    userId: string,
    inviteId: string,
    enterRoom: EnterRoomHandler,
    leaveRoom?: RollbackJoinHandler,
  ): Promise<RoomView> {
    this.assertActionAllowed(userId);

    return this.locks.runExclusive(`invite:${inviteId}`, async () => {
      const record = await this.loadInvite(inviteId);
      this.assertInviteeAccess(record, userId);

      if (record.status === 'EXPIRED') {
        throw new ApiError('Invite has expired', 410, ERROR_CODES.INVITE_EXPIRED);
      }

      if (record.status === 'ACCEPTED') {
        // Idempotent replay: re-attach socket via existing join/reconnect flow without touching invite state.
        const mode: EnterRoomMode = record.game.status === 'IN_PROGRESS' ? 'reconnect' : 'join';
        return this.locks.runExclusive(`player-room:${userId}`, () => enterRoom(record.game.roomCode, mode));
      }

      if (record.status !== 'PENDING') {
        throw new ApiError('Invite is no longer pending', 409, ERROR_CODES.INVITE_NOT_PENDING);
      }

      const now = this.nowMs();
      if (record.expiresAt.getTime() <= now) {
        await this.transitionAndNotify(record, 'EXPIRED');
        throw new ApiError('Invite has expired', 410, ERROR_CODES.INVITE_EXPIRED);
      }

      const pair = normalizeUserPairForInvite(userId, record.initiatorId);
      const friendship = await this.client.friendship.findUnique({
        where: { userLowId_userHighId: pair },
        select: { id: true },
      });
      if (!friendship) {
        throw new ApiError('You can only accept invites from friends', 403, ERROR_CODES.NOT_FRIENDS);
      }

      if (record.game.status !== 'PENDING') {
        await this.transitionAndNotify(record, 'CANCELLED');
        throw new ApiError('Room is not accepting players', 409, ERROR_CODES.INVITE_ROOM_UNAVAILABLE);
      }
      if (record.game.expiresAt && record.game.expiresAt.getTime() <= now) {
        await this.transitionAndNotify(record, 'EXPIRED');
        throw new ApiError('Room has expired', 410, ERROR_CODES.INVITE_EXPIRED);
      }
      if (record.game.player2Id !== null && record.game.player2Id !== userId) {
        await this.transitionAndNotify(record, 'CANCELLED');
        throw new ApiError('Room is full', 409, ERROR_CODES.INVITE_ROOM_UNAVAILABLE);
      }

      // Reuse the existing room join flow first; invite is marked ACCEPTED only on success.
      // On any join error (active game, full room, etc.) the invite stays PENDING and current game is untouched.
      let view: RoomView;
      try {
        view = await this.locks.runExclusive(`player-room:${userId}`, () => enterRoom(record.game.roomCode, 'join'));
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 410) {
          this.emitTerminalSnapshot(record, 'EXPIRED');
        } else if (error instanceof ApiError && error.statusCode === 404) {
          // Room vanished concurrently (e.g. host closed it): make sure invitee modal closes immediately.
          this.emitTerminalSnapshot(record, 'CANCELLED');
        }
        throw error;
      }

      const acceptedTransition = await this.transitionAndNotify(record, 'ACCEPTED');
      if (acceptedTransition.persisted && acceptedTransition.view.status === 'ACCEPTED') {
        return view;
      }

      // enterRoom already joined the player, but invite was concurrently cancelled/expired or cascade-deleted
      // (e.g. unfriend or room close). Roll back the room join so player is not stuck in an unwanted active room.
      if (leaveRoom) {
        try {
          await leaveRoom(record.game.roomCode);
        } catch (rollbackError) {
          logger.error('Failed to roll back room join after lost invite transition', {
            inviteId: record.id,
            roomCode: record.game.roomCode,
            error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
          });
        }
      }

      if (acceptedTransition.view.status === 'EXPIRED') {
        throw new ApiError('Invite has expired', 410, ERROR_CODES.INVITE_EXPIRED);
      }
      if (!acceptedTransition.persisted) {
        throw new ApiError('Room is not accepting players', 409, ERROR_CODES.INVITE_ROOM_UNAVAILABLE);
      }
      throw new ApiError('Invite is no longer pending', 409, ERROR_CODES.INVITE_NOT_PENDING);
    });
  }

  async declineInvite(userId: string, inviteId: string): Promise<{ invite: BattleInviteView }> {
    this.assertActionAllowed(userId);

    return this.locks.runExclusive(`invite:${inviteId}`, async () => {
      const record = await this.loadInvite(inviteId);
      this.assertInviteeAccess(record, userId);
      return this.finishDecision(record, 'DECLINED');
    });
  }

  async cancelInvite(userId: string, inviteId: string): Promise<{ invite: BattleInviteView }> {
    this.assertActionAllowed(userId);

    return this.locks.runExclusive(`invite:${inviteId}`, async () => {
      const record = await this.loadInvite(inviteId);
      if (!record || record.initiatorId !== userId) {
        throw new ApiError('Invite not found', 404, ERROR_CODES.NOT_FOUND);
      }
      return this.finishDecision(record, 'CANCELLED');
    });
  }

  async cancelPendingForRoom(roomCodeInput: string): Promise<void> {
    if (this.stopped) {
      return;
    }

    const roomCode = normalizeRoomCodeForInvite(roomCodeInput);
    const rows = await this.client.battleInvite.findMany({
      where: { status: 'PENDING', game: { roomCode } },
      select: inviteWithPartiesSelect,
    });

    if (rows.length === 0) {
      return;
    }

    const ids = rows.map((row) => row.id);
    const now = new Date(this.nowMs());
    const nowIso = now.toISOString();

    await this.client.battleInvite.updateMany({
      where: { id: { in: ids }, status: 'PENDING' },
      data: { status: 'CANCELLED', respondedAt: now, version: { increment: 1 } },
    });

    // Re-read versions so we only announce CANCELLED for rows actually transitioned by this update,
    // never overwriting a concurrent ACCEPTED/EXPIRED with a stale CANCELLED push.
    const freshRows = await this.client.battleInvite.findMany({
      where: { id: { in: ids }, status: 'CANCELLED' },
      select: { id: true, version: true },
    });
    const cancelledVersions = new Map(freshRows.map((row) => [row.id, row.version]));

    for (const row of rows) {
      if (cancelledVersions.get(row.id) !== row.version + 1) {
        continue;
      }
      this.clearExpiryTimer(row.id);
      const view: BattleInviteView = {
        ...toBattleInviteView(row),
        status: 'CANCELLED',
        respondedAt: nowIso,
        version: row.version + 1,
      };
      this.emitInviteUpdatedToBoth(row.initiatorId, row.inviteeId, view);
    }
  }

  notifyCancelledInvites(views: BattleInviteView[]): void {
    for (const view of views) {
      this.clearExpiryTimer(view.id);
      this.emitInviteUpdatedToBoth(view.initiator.userId, view.invitee.userId, view);
    }
  }

  async listIncomingPending(userId: string): Promise<BattleInviteView[]> {
    const rows = await this.client.battleInvite.findMany({
      where: {
        inviteeId: userId,
        status: 'PENDING',
        expiresAt: { gt: new Date(this.nowMs()) },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: inviteWithPartiesSelect,
    });

    return rows.map((row) => toBattleInviteView(row));
  }

  async listPendingForSync(userId: string): Promise<BattleInviteSyncResult> {
    if (!this.checkSyncLimit(`invite:sync:${userId}`)) {
      throw new ApiError('Too many requests', 429, ERROR_CODES.RATE_LIMITED);
    }

    const now = new Date(this.nowMs());
    const [incomingRows, outgoingRows] = await Promise.all([
      this.client.battleInvite.findMany({
        where: { inviteeId: userId, status: 'PENDING', expiresAt: { gt: now } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: inviteWithPartiesSelect,
      }),
      this.client.battleInvite.findMany({
        where: { initiatorId: userId, status: 'PENDING', expiresAt: { gt: now } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: inviteWithPartiesSelect,
      }),
    ]);

    return {
      incoming: incomingRows.map((row) => toBattleInviteView(row)),
      outgoing: outgoingRows.map((row) => toBattleInviteView(row)),
    };
  }

  private async finishDecision(
    record: InviteWithPartiesRecord,
    target: 'DECLINED' | 'CANCELLED',
  ): Promise<{ invite: BattleInviteView }> {
    if (record.status === target) {
      // Idempotent replay returns current state without touching respondedAt/version or resending push.
      return { invite: toBattleInviteView(record) };
    }

    if (record.status !== 'PENDING') {
      if (record.status === 'EXPIRED') {
        throw new ApiError('Invite has expired', 410, ERROR_CODES.INVITE_EXPIRED);
      }
      throw new ApiError('Invite is no longer pending', 409, ERROR_CODES.INVITE_NOT_PENDING);
    }

    if (record.expiresAt.getTime() <= this.nowMs()) {
      await this.transitionAndNotify(record, 'EXPIRED');
      throw new ApiError('Invite has expired', 410, ERROR_CODES.INVITE_EXPIRED);
    }

    const transition = await this.transitionAndNotify(record, target);
    if (!transition.changed && transition.view.status !== target) {
      throw new ApiError('Invite is no longer pending', 409, ERROR_CODES.INVITE_NOT_PENDING);
    }
    return { invite: transition.view };
  }

  private async expireOne(inviteId: string): Promise<void> {
    if (this.stopped) {
      return;
    }

    await this.locks.runExclusive(`invite:${inviteId}`, async () => {
      const record = await this.loadInvite(inviteId);
      if (!record || record.status !== 'PENDING') {
        this.clearExpiryTimer(inviteId);
        return;
      }

      if (record.expiresAt.getTime() > this.nowMs()) {
        this.scheduleExpiry({ id: record.id, expiresAt: record.expiresAt });
        return;
      }

      await this.transitionAndNotify(record, 'EXPIRED');
    });
  }

  private async transitionAndNotify(
    record: InviteWithPartiesRecord,
    target: 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED',
  ): Promise<{ changed: boolean; persisted: boolean; view: BattleInviteView }> {
    const now = new Date(this.nowMs());
    const updated = await this.client.battleInvite.updateMany({
      where: { id: record.id, status: 'PENDING', version: record.version },
      data: {
        status: target,
        respondedAt: now,
        version: { increment: 1 },
      },
    });

    this.clearExpiryTimer(record.id);

    const fresh = await this.client.battleInvite.findUnique({
      where: { id: record.id },
      select: inviteWithPartiesSelect,
    });

    if (fresh) {
      const view = toBattleInviteView(fresh);
      if (updated.count > 0) {
        this.emitInviteUpdatedToBoth(record.initiatorId, record.inviteeId, view);
      }
      return { changed: updated.count > 0, persisted: true, view };
    }

    // Row was cascade-deleted concurrently (e.g. room deleted): still close modals on clients,
    // but never report ACCEPTED for a row that no longer exists in the database.
    const fallbackStatus = target === 'ACCEPTED' ? 'CANCELLED' : target;
    const view = this.emitTerminalSnapshot(record, fallbackStatus);
    return { changed: false, persisted: false, view };
  }

  private emitTerminalSnapshot(
    record: InviteWithPartiesRecord,
    status: 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED',
  ): BattleInviteView {
    const view: BattleInviteView = {
      ...toBattleInviteView(record),
      status,
      respondedAt: new Date(this.nowMs()).toISOString(),
      version: record.version + 1,
    };
    this.clearExpiryTimer(record.id);
    this.emitInviteUpdatedToBoth(record.initiatorId, record.inviteeId, view);
    return view;
  }

  private scheduleExpiry(item: { id: string; expiresAt: Date }): void {
    if (this.stopped) {
      return;
    }

    this.clearExpiryTimer(item.id);
    const delay = Math.max(0, item.expiresAt.getTime() - this.nowMs());
    const timer = setTimeout(() => {
      this.timers.delete(item.id);
      void this.expireOne(item.id).catch((error: unknown) => {
        logger.error('Failed to expire battle invite by timer', {
          inviteId: item.id,
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }, delay);
    timer.unref?.();
    this.timers.set(item.id, timer);
  }

  private clearExpiryTimer(inviteId: string): void {
    const timer = this.timers.get(inviteId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(inviteId);
    }
  }

  private loadInvite(inviteId: string): Promise<InviteWithPartiesRecord | null> {
    return this.client.battleInvite.findUnique({
      where: { id: inviteId },
      select: inviteWithPartiesSelect,
    });
  }

  private assertInviteeAccess(
    record: InviteWithPartiesRecord | null,
    userId: string,
  ): asserts record is InviteWithPartiesRecord {
    if (!record || record.inviteeId !== userId) {
      throw new ApiError('Invite not found', 404, ERROR_CODES.NOT_FOUND);
    }
  }

  private assertSendAllowed(userId: string): void {
    if (!this.checkSendLimit(`invite-send:${userId}`)) {
      throw new ApiError('Too many requests', 429, ERROR_CODES.RATE_LIMITED);
    }
  }

  private assertPairSendAllowed(initiatorId: string, inviteeId: string): void {
    if (!this.checkPairSendLimit(`invite-pair-send:${initiatorId}:${inviteeId}`)) {
      throw new ApiError('Too many requests', 429, ERROR_CODES.RATE_LIMITED);
    }
  }

  private assertActionAllowed(userId: string): void {
    if (!this.checkActionLimit(`invite-action:${userId}`)) {
      throw new ApiError('Too many requests', 429, ERROR_CODES.RATE_LIMITED);
    }
  }

  private emitInviteUpdatedToBoth(initiatorId: string, inviteeId: string, invite: BattleInviteView): void {
    for (const recipientId of new Set([initiatorId, inviteeId])) {
      this.safeEmit(recipientId, INVITE_EVENTS.UPDATED, { invite });
    }
  }

  private safeEmit(userId: string, event: string, payload: unknown): void {
    if (this.stopped) {
      return;
    }

    try {
      this.emitToUser(userId, event, payload);
    } catch (error) {
      logger.error('Failed to emit battle invite socket event', {
        userId,
        event,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

export const defaultInviteService = new InviteService();
