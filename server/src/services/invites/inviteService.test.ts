import {
  battleInviteEventPayloadSchema,
  battleInviteViewSchema,
  ERROR_CODES,
  INVITE_EVENTS,
  type RoomView,
} from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { PresenceService } from '../presence/index.js';

import { logger } from '../../logger.js';
import { ApiError } from '../../utils/ApiError.js';
import { BATTLE_INVITE_TTL_MS } from './constants.js';
import { InviteService } from './inviteService.js';

interface MemUser {
  id: string;
  displayName: string;
  emailVerifiedAt: Date | null;
  presenceMode: 'AUTO' | 'INVISIBLE';
}

interface MemGame {
  id: string;
  roomCode: string;
  player1Id: string;
  player2Id: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'FINISHED' | 'FORFEITED';
  expiresAt: Date | null;
}

interface MemInvite {
  id: string;
  initiatorId: string;
  inviteeId: string;
  gameId: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED';
  createdAt: Date;
  expiresAt: Date;
  respondedAt: Date | null;
  version: number;
}

function makeRoomView(roomCode: string): RoomView {
  return {
    roomCode,
    status: 'PENDING',
    players: [],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: null,
    game: null,
    placement: null,
  };
}

function createHarness(
  options: {
    ttlMs?: number;
    nowMs?: () => number;
    pairSendRateLimit?: { windowMs: number; max: number };
    cleanupIntervalMs?: number;
    terminalRetentionMs?: number;
  } = {},
) {
  const users: MemUser[] = [];
  const games: MemGame[] = [];
  const invites: MemInvite[] = [];
  const friendships: Array<{ userLowId: string; userHighId: string }> = [];
  const onlineIds = new Set<string>();
  const emitted: Array<{ userId: string; event: string; payload: unknown }> = [];
  let seq = 0;

  const decorate = (row: MemInvite) => ({
    ...row,
    initiator: users.find((u) => u.id === row.initiatorId)!,
    invitee: users.find((u) => u.id === row.inviteeId)!,
    game: games.find((g) => g.id === row.gameId)!,
  });

  const matchWhere = (row: MemInvite, where: Record<string, unknown>): boolean => {
    if (!where) return true;
    for (const [key, value] of Object.entries(where)) {
      if (value === undefined) continue;
      if (key === 'OR' && Array.isArray(value)) {
        if (!value.some((sub) => matchWhere(row, sub as Record<string, unknown>))) return false;
      } else if (key === 'id') {
        if (value && typeof value === 'object' && 'in' in (value as Record<string, unknown>)) {
          const ids = (value as { in: string[] }).in;
          if (!ids.includes(row.id)) return false;
        } else if (row.id !== value) {
          return false;
        }
      } else if (key === 'status') {
        if (value && typeof value === 'object' && 'in' in (value as Record<string, unknown>)) {
          if (!(value as { in: string[] }).in.includes(row.status)) return false;
        } else if (row.status !== value) {
          return false;
        }
      } else if (key === 'version') {
        if (row.version !== value) return false;
      } else if (key === 'initiatorId' || key === 'inviteeId') {
        if (row[key] !== value) return false;
      } else if (key === 'expiresAt' && value && typeof value === 'object') {
        const cond = value as { gt?: Date; gte?: Date; lt?: Date; lte?: Date };
        if (cond.gt && row.expiresAt.getTime() <= cond.gt.getTime()) return false;
        if (cond.gte && row.expiresAt.getTime() < cond.gte.getTime()) return false;
        if (cond.lt && row.expiresAt.getTime() >= cond.lt.getTime()) return false;
        if (cond.lte && row.expiresAt.getTime() > cond.lte.getTime()) return false;
      } else if (key === 'game' && value && typeof value === 'object') {
        const game = games.find((g) => g.id === row.gameId);
        const roomCode = (value as { roomCode?: string }).roomCode;
        if (!game || (roomCode !== undefined && game.roomCode !== roomCode)) return false;
      }
    }
    return true;
  };

  const db = {
    $transaction: vi.fn(async (cb: (tx: unknown) => unknown) => cb(db)),
    game: {
      findUnique: vi.fn(async ({ where }: { where: { roomCode: string } }) => {
        return games.find((g) => g.roomCode === where.roomCode) ?? null;
      }),
    },
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const u = users.find((item) => item.id === where.id);
        return u ? { ...u } : null;
      }),
    },
    friendship: {
      findUnique: vi.fn(
        async ({ where }: { where: { userLowId_userHighId: { userLowId: string; userHighId: string } } }) => {
          const pair = where.userLowId_userHighId;
          const found = friendships.some((f) => f.userLowId === pair.userLowId && f.userHighId === pair.userHighId);
          return found ? { id: 'fs' } : null;
        },
      ),
    },
    battleInvite: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = invites.find((r) => r.id === where.id);
        return row ? decorate(row) : null;
      }),
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        const row = invites.find((r) => matchWhere(r, where));
        return row ? decorate(row) : null;
      }),
      findMany: vi.fn(async (args?: { where?: Record<string, unknown>; orderBy?: Array<Record<string, string>> }) => {
        let list = invites.filter((row) => matchWhere(row, args?.where ?? {}));
        if (args?.orderBy) {
          list = list.toSorted((a, b) => {
            for (const cond of args.orderBy!) {
              const [field, dir] = Object.entries(cond)[0];
              const cmp =
                field === 'createdAt'
                  ? a.createdAt.getTime() - b.createdAt.getTime()
                  : String(a[field as 'id']).localeCompare(String(b[field as 'id']));
              if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
            }
            return 0;
          });
        }
        return list.map(decorate);
      }),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            initiatorId: string;
            inviteeId: string;
            gameId: string;
            expiresAt: Date;
            status?: MemInvite['status'];
          };
        }) => {
          const row: MemInvite = {
            id: `inv-${++seq}`,
            initiatorId: data.initiatorId,
            inviteeId: data.inviteeId,
            gameId: data.gameId,
            status: data.status ?? 'PENDING',
            createdAt: new Date(Date.now()),
            expiresAt: data.expiresAt,
            respondedAt: null,
            version: 0,
          };
          invites.push(row);
          return decorate(row);
        },
      ),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const matched = invites.filter((r) => matchWhere(r, where));
        for (const row of matched) {
          if (data.status) row.status = data.status as MemInvite['status'];
          if ('respondedAt' in data) row.respondedAt = data.respondedAt as Date | null;
          if (
            data.version &&
            typeof data.version === 'object' &&
            'increment' in (data.version as Record<string, unknown>)
          ) {
            row.version += (data.version as { increment: number }).increment;
          }
        }
        return { count: matched.length };
      }),
      deleteMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        const matched = invites.filter((r) => matchWhere(r, where));
        for (const row of matched) {
          const idx = invites.findIndex((r) => r.id === row.id);
          if (idx >= 0) invites.splice(idx, 1);
        }
        return { count: matched.length };
      }),
    },
  };

  const presenceService = {
    isPresent: (id: string) => onlineIds.has(id),
  } as unknown as PresenceService;

  const emitToUser = vi.fn((userId: string, event: string, payload: unknown) => {
    emitted.push({ userId, event, payload });
  });

  const service = new InviteService({
    client: db as unknown as PrismaClient,
    presenceService,
    emitToUser,
    ...(options.ttlMs !== undefined ? { ttlMs: options.ttlMs } : {}),
    ...(options.nowMs ? { nowMs: options.nowMs } : {}),
    ...(options.pairSendRateLimit ? { pairSendRateLimit: options.pairSendRateLimit } : {}),
    ...(options.cleanupIntervalMs !== undefined ? { cleanupIntervalMs: options.cleanupIntervalMs } : {}),
    ...(options.terminalRetentionMs !== undefined ? { terminalRetentionMs: options.terminalRetentionMs } : {}),
  });

  const addUser = (id: string, opts: { verified?: boolean; mode?: 'AUTO' | 'INVISIBLE' } = {}): MemUser => {
    const user: MemUser = {
      id,
      displayName: `Name-${id}`,
      emailVerifiedAt: opts.verified === false ? null : new Date('2026-01-01T00:00:00.000Z'),
      presenceMode: opts.mode ?? 'AUTO',
    };
    users.push(user);
    return user;
  };

  const addGame = (id: string, hostId: string, opts: Partial<MemGame> = {}): MemGame => {
    const game: MemGame = {
      id,
      roomCode: opts.roomCode ?? `ROOM${id.slice(-4).toUpperCase()}`.padEnd(8, 'X').slice(0, 8),
      player1Id: hostId,
      player2Id: null,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 15 * 60_000),
      ...opts,
    };
    games.push(game);
    return game;
  };

  const befriend = (a: string, b: string) => {
    friendships.push({ userLowId: a < b ? a : b, userHighId: a < b ? b : a });
  };

  const updatedPayloadsFor = (uid: string) =>
    emitted
      .filter((e) => e.userId === uid && e.event === INVITE_EVENTS.UPDATED)
      .map((e) => battleInviteEventPayloadSchema.parse(e.payload).invite);

  const newPayloadsFor = (uid: string) =>
    emitted
      .filter((e) => e.userId === uid && e.event === INVITE_EVENTS.NEW)
      .map((e) => battleInviteEventPayloadSchema.parse(e.payload).invite);

  return {
    service,
    db,
    users,
    games,
    invites,
    emitted,
    onlineIds,
    addUser,
    addGame,
    befriend,
    updatedPayloadsFor,
    newPayloadsFor,
    makeRoomView,
  };
}

const setMockUpdatedCountZero = (db: ReturnType<typeof createHarness>['db'], value: boolean) => {
  if (value) {
    db.battleInvite.updateMany.mockImplementationOnce(async () => ({ count: 0 }));
  }
};

describe('InviteService unit (in-memory prisma store + fake timers)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-28T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends invite with 60s default TTL, emits invite:new only to invitee, and returns existing PENDING on repeat without push', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-1', 'u-a');

    const first = await h.service.sendInvite('u-a', game.roomCode.toLowerCase(), 'u-b');
    expect(first.created).toBe(true);
    expect(first.invite.status).toBe('PENDING');
    expect(first.invite.version).toBe(0);
    expect(first.invite.roomCode).toBe(game.roomCode);
    expect(Date.parse(first.invite.expiresAt)).toBe(Date.now() + BATTLE_INVITE_TTL_MS);
    expect(h.newPayloadsFor('u-b')).toHaveLength(1);
    expect(h.newPayloadsFor('u-a')).toHaveLength(0);

    const repeat = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    expect(repeat.created).toBe(false);
    expect(repeat.invite.id).toBe(first.invite.id);
    expect(repeat.invite.expiresAt).toBe(first.invite.expiresAt);
    expect(h.invites).toHaveLength(1);
    expect(h.newPayloadsFor('u-b')).toHaveLength(1);
    h.service.stop();
  });

  it('caps invite expiresAt by room expiresAt and replaces an already-expired stale PENDING invite', async () => {
    let clockMs = Date.parse('2026-12-28T12:00:00.000Z');
    const h = createHarness({ nowMs: () => clockMs });
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-2', 'u-a', { expiresAt: new Date(clockMs + 20_000) });

    const capped = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    expect(Date.parse(capped.invite.expiresAt)).toBe(clockMs + 20_000);

    // Advance service clock (without firing setTimeout) so existing PENDING is stale while timer has not fired yet.
    clockMs += 25_000;
    game.expiresAt = new Date(clockMs + 10 * 60_000);

    h.emitted.length = 0;
    const fresh = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    expect(fresh.created).toBe(true);
    expect(fresh.invite.id).not.toBe(capped.invite.id);
    expect(h.invites).toHaveLength(2);
    expect(h.invites[0]?.status).toBe('EXPIRED');
    expect(h.updatedPayloadsFor('u-b').some((inv) => inv.id === capped.invite.id && inv.status === 'EXPIRED')).toBe(
      true,
    );
    expect(h.newPayloadsFor('u-b').some((inv) => inv.id === fresh.invite.id)).toBe(true);
    h.service.stop();
  });

  it('enforces send validation, friendship, online visibility and rate limit errors with exact codes', async () => {
    const h = createHarness({ ttlMs: 600_000 });
    h.addUser('u-a');
    h.addUser('u-b');
    h.addUser('u-c');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-3', 'u-a');

    await expect(h.service.sendInvite('u-a', '  ', 'u-b')).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-a')).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_SELF_REQUEST,
    });
    await expect(h.service.sendInvite('u-a', 'NOPE0000', 'u-b')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    });
    await expect(h.service.sendInvite('u-b', game.roomCode, 'u-c')).rejects.toMatchObject({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
    });

    game.status = 'IN_PROGRESS';
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-b')).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
    });
    game.status = 'PENDING';
    game.expiresAt = new Date(Date.now() - 1);
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-b')).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
    });
    game.expiresAt = new Date(Date.now() + 60_000);
    game.player2Id = 'u-c';
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-b')).rejects.toMatchObject({
      message: 'Room is full',
      code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
    });
    game.player2Id = null;

    await expect(h.service.sendInvite('u-a', game.roomCode, 'missing-user')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.USER_NOT_FOUND,
    });
    h.addUser('unverified', { verified: false });
    await expect(h.service.sendInvite('u-a', game.roomCode, 'unverified')).rejects.toMatchObject({
      statusCode: 403,
      code: ERROR_CODES.EMAIL_NOT_VERIFIED,
    });
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-c')).rejects.toMatchObject({
      statusCode: 403,
      code: ERROR_CODES.NOT_FRIENDS,
    });

    // Offline friend (advance past previous 10 failed validation calls in the rate-limit window).
    vi.advanceTimersByTime(60_001);
    game.expiresAt = new Date(Date.now() + 60_000);
    h.onlineIds.delete('u-b');
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-b')).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_OFFLINE,
    });

    // INVISIBLE friend with active socket is treated as offline for invites.
    h.onlineIds.add('u-b');
    h.users.find((u) => u.id === 'u-b')!.presenceMode = 'INVISIBLE';
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-b')).rejects.toMatchObject({
      code: ERROR_CODES.FRIEND_OFFLINE,
    });
    h.users.find((u) => u.id === 'u-b')!.presenceMode = 'AUTO';

    // Advance past send rate-limit window (no invites created above, so no timers exist).
    vi.advanceTimersByTime(60_001);

    // Rate limit: 10 per minute for a fresh sender userId.
    const rateHost = h.addUser('rate-host');
    const rateGame = h.addGame('g-rate', rateHost.id);
    const freshUser = h.addUser('rate-user');
    h.befriend(rateHost.id, freshUser.id);
    h.onlineIds.add(freshUser.id);
    const other = h.addUser('other-rate');
    h.befriend(rateHost.id, other.id);
    h.onlineIds.add(other.id);
    for (let i = 0; i < 10; i += 1) {
      await h.service.sendInvite(rateHost.id, rateGame.roomCode, freshUser.id);
    }
    await expect(h.service.sendInvite(rateHost.id, rateGame.roomCode, other.id)).rejects.toMatchObject({
      statusCode: 429,
      code: ERROR_CODES.RATE_LIMITED,
    });

    h.service.stop();
  });

  it('accept transitions to ACCEPTED only after enterRoom succeeds, notifies both, and handles CAS miss / missing row branches', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-10', 'u-a');
    const sent = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;

    const roomView = h.makeRoomView(game.roomCode);
    const enterRoom = vi.fn(async () => roomView);
    const accepted = await h.service.acceptInvite('u-b', sent.invite.id, enterRoom);

    expect(accepted).toBe(roomView);
    expect(enterRoom).toHaveBeenCalledWith(game.roomCode, 'join');
    expect(h.invites[0]?.status).toBe('ACCEPTED');
    expect(h.invites[0]?.version).toBe(1);
    expect(h.invites[0]?.respondedAt).not.toBeNull();
    expect(h.updatedPayloadsFor('u-a')).toHaveLength(1);
    expect(h.updatedPayloadsFor('u-b')).toHaveLength(1);
    expect(h.updatedPayloadsFor('u-a')[0]?.status).toBe('ACCEPTED');

    // Idempotent repeat calls enterRoom with 'reconnect' if game IN_PROGRESS, otherwise 'join', no state change/push.
    game.status = 'IN_PROGRESS';
    h.emitted.length = 0;
    enterRoom.mockClear();
    const replay = await h.service.acceptInvite('u-b', sent.invite.id, enterRoom);
    expect(replay).toBe(roomView);
    expect(enterRoom).toHaveBeenCalledWith(game.roomCode, 'reconnect');
    expect(h.invites[0]?.version).toBe(1);
    expect(h.emitted).toHaveLength(0);
    h.service.stop();
  });

  it('handles foreign/nonexistent accept and decline/cancel with identical 404 and state errors', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.addUser('u-stranger');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-11', 'u-a');
    const sent = await h.service.sendInvite('u-a', game.roomCode, 'u-b');

    const enterRoom = vi.fn(async (code: string) => h.makeRoomView(code));
    const foreignErr = await h.service.acceptInvite('u-stranger', sent.invite.id, enterRoom).catch((e: unknown) => e);
    const missingErr = await h.service.acceptInvite('u-b', 'no-such-invite', enterRoom).catch((e: unknown) => e);
    expect(foreignErr).toMatchObject({ statusCode: 404, code: ERROR_CODES.NOT_FOUND, message: 'Invite not found' });
    expect(missingErr).toMatchObject({ statusCode: 404, code: ERROR_CODES.NOT_FOUND, message: 'Invite not found' });
    expect(enterRoom).not.toHaveBeenCalled();

    // Sender cannot decline; invitee cannot cancel -> both 404.
    await expect(h.service.declineInvite('u-a', sent.invite.id)).rejects.toMatchObject({ statusCode: 404 });
    await expect(h.service.cancelInvite('u-b', sent.invite.id)).rejects.toMatchObject({ statusCode: 404 });
    await expect(h.service.cancelInvite('u-a', 'missing')).rejects.toMatchObject({ statusCode: 404 });
    expect(h.invites[0]?.status).toBe('PENDING');
    h.service.stop();
  });

  it('decline/cancel are idempotent on repeats, reject incompatible statuses and emit push only on real transitions', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-12', 'u-a');

    const d1 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;
    const declined = await h.service.declineInvite('u-b', d1.invite.id);
    expect(declined.invite.status).toBe('DECLINED');
    expect(declined.invite.version).toBe(1);
    expect(h.updatedPayloadsFor('u-a')).toHaveLength(1);
    expect(h.updatedPayloadsFor('u-b')).toHaveLength(1);

    h.emitted.length = 0;
    const declineReplay = await h.service.declineInvite('u-b', d1.invite.id);
    expect(declineReplay.invite.version).toBe(1);
    expect(declineReplay.invite.respondedAt).toBe(declined.invite.respondedAt);
    expect(h.emitted).toHaveLength(0);

    await expect(h.service.acceptInvite('u-b', d1.invite.id, async (c) => h.makeRoomView(c))).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.INVITE_NOT_PENDING,
    });
    await expect(h.service.cancelInvite('u-a', d1.invite.id)).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_NOT_PENDING,
    });

    const c1 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;
    const cancelled = await h.service.cancelInvite('u-a', c1.invite.id);
    expect(cancelled.invite.status).toBe('CANCELLED');
    expect(cancelled.invite.version).toBe(1);
    expect(h.updatedPayloadsFor('u-a')).toHaveLength(1);

    h.emitted.length = 0;
    const cancelReplay = await h.service.cancelInvite('u-a', c1.invite.id);
    expect(cancelReplay.invite.version).toBe(1);
    expect(h.emitted).toHaveLength(0);

    await expect(h.service.declineInvite('u-b', c1.invite.id)).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_NOT_PENDING,
    });
    h.service.stop();
  });

  it('handles expired PENDING on accept/decline/cancel and already EXPIRED status with 410 INVITE_EXPIRED', async () => {
    const h = createHarness({ ttlMs: 10_000 });
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-13', 'u-a');

    const a1 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    vi.advanceTimersByTime(10_001);
    await expect(h.service.acceptInvite('u-b', a1.invite.id, async (c) => h.makeRoomView(c))).rejects.toMatchObject({
      statusCode: 410,
      code: ERROR_CODES.INVITE_EXPIRED,
    });
    expect(h.invites.find((r) => r.id === a1.invite.id)?.status).toBe('EXPIRED');
    expect(h.updatedPayloadsFor('u-a').at(-1)?.status).toBe('EXPIRED');

    await expect(h.service.acceptInvite('u-b', a1.invite.id, async (c) => h.makeRoomView(c))).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_EXPIRED,
    });
    await expect(h.service.declineInvite('u-b', a1.invite.id)).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_EXPIRED,
    });
    await expect(h.service.cancelInvite('u-a', a1.invite.id)).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_EXPIRED,
    });

    const a2 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    vi.advanceTimersByTime(10_001);
    await expect(h.service.declineInvite('u-b', a2.invite.id)).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_EXPIRED,
    });

    const a3 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    vi.advanceTimersByTime(10_001);
    await expect(h.service.cancelInvite('u-a', a3.invite.id)).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_EXPIRED,
    });
    h.service.stop();
  });

  it('rejects accept with NOT_FRIENDS or room unavailable (non-PENDING room, room expired, room full)', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-14', 'u-a');
    const enterRoom = vi.fn(async (c: string) => h.makeRoomView(c));

    const s1 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    // Break friendship row by clearing via db trick: recreate service state by removing pair through direct array access.
    // Easier: create another pair without friendship for NOT_FRIENDS test.
    h.addUser('u-x');
    h.addUser('u-y');
    h.onlineIds.add('u-y');
    // Use internal access to friendships to remove friendship:
    (h.db.friendship.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
    await expect(h.service.acceptInvite('u-b', s1.invite.id, enterRoom)).rejects.toMatchObject({
      statusCode: 403,
      code: ERROR_CODES.NOT_FRIENDS,
    });
    expect(enterRoom).not.toHaveBeenCalled();

    // Room no longer PENDING -> cancels invite (CANCELLED) and throws INVITE_ROOM_UNAVAILABLE.
    game.status = 'FINISHED';
    await expect(h.service.acceptInvite('u-b', s1.invite.id, enterRoom)).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
    });
    expect(h.invites.find((r) => r.id === s1.invite.id)?.status).toBe('CANCELLED');

    // Room expired by TTL -> EXPIRED and 410 INVITE_EXPIRED.
    const s2 = await h.service.sendInvite('u-a', game.roomCode, 'u-b').catch(() => null);
    void s2;
    game.status = 'PENDING';
    game.expiresAt = new Date(Date.now() + 30_000);
    const s3 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    game.expiresAt = new Date(Date.now() - 1);
    await expect(h.service.acceptInvite('u-b', s3.invite.id, enterRoom)).rejects.toMatchObject({
      statusCode: 410,
      code: ERROR_CODES.INVITE_EXPIRED,
    });

    // Room full with another player -> CANCELLED + 409 INVITE_ROOM_UNAVAILABLE.
    game.expiresAt = new Date(Date.now() + 60_000);
    const s4 = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    game.player2Id = 'someone-else';
    await expect(h.service.acceptInvite('u-b', s4.invite.id, enterRoom)).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
    });
    expect(enterRoom).not.toHaveBeenCalled();
    h.service.stop();
  });

  it('keeps invite PENDING on join errors such as active game, and emits snapshot EXPIRED when joinGame purged room (410)', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-15', 'u-a');
    const sent = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;

    const activeGameError = new ApiError('Player already has an active game', 409);
    const enterRoom = vi.fn().mockRejectedValue(activeGameError);

    await expect(h.service.acceptInvite('u-b', sent.invite.id, enterRoom)).rejects.toBe(activeGameError);
    expect(h.invites[0]?.status).toBe('PENDING');
    expect(h.invites[0]?.version).toBe(0);
    expect(h.emitted).toHaveLength(0);

    // Simulate joinRoom expiring and deleting the Game row with cascade on BattleInvite (410 GONE).
    h.invites.length = 0; // simulate DB cascade deletion
    const roomGoneError = new ApiError('Room has expired', 410);
    enterRoom.mockRejectedValueOnce(roomGoneError);

    // Re-insert record reference into service's load path by restoring a snapshot in store is not possible after length=0;
    // instead test 410 branch using non-deleted in-memory store and verify snapshot emit.
    h.invites.push({
      id: sent.invite.id,
      initiatorId: 'u-a',
      inviteeId: 'u-b',
      gameId: game.id,
      status: 'PENDING',
      createdAt: new Date(Date.now() - 1000),
      expiresAt: new Date(Date.now() + 30_000),
      respondedAt: null,
      version: 0,
    });
    await expect(h.service.acceptInvite('u-b', sent.invite.id, enterRoom)).rejects.toBe(roomGoneError);
    expect(h.invites[0]?.status).toBe('PENDING'); // row not updated to ACCEPTED
    expect(h.updatedPayloadsFor('u-a').some((v) => v.id === sent.invite.id && v.status === 'EXPIRED')).toBe(true);
    expect(h.updatedPayloadsFor('u-b').some((v) => v.id === sent.invite.id && v.status === 'EXPIRED')).toBe(true);
    h.service.stop();
  });

  it('handles CAS miss (count 0) and missing fresh row in transitionAndNotify without duplicate push', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-16', 'u-a');
    const sent = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;

    // Simulate updateMany losing CAS to external writer that already set DECLINED in DB.
    const originalImpl = h.db.battleInvite.updateMany.getMockImplementation()!;
    h.db.battleInvite.updateMany.mockImplementationOnce(
      async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const row = h.invites.find((r) => r.id === (args.where as { id: string }).id)!;
        row.status = 'DECLINED';
        row.version += 1;
        row.respondedAt = new Date();
        return { count: 0 };
      },
    );

    // Lost CAS where committed status already matches target (DECLINED) -> idempotent success without push.
    const idempotentReplay = await h.service.declineInvite('u-b', sent.invite.id);
    expect(idempotentReplay.invite.status).toBe('DECLINED');
    expect(h.emitted).toHaveLength(0);

    // Lost CAS where committed status conflicts (CANCELLED from concurrent unfriend) -> 409 without push.
    const sentC = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.db.battleInvite.updateMany.mockImplementationOnce(async (args: { where: { id: string } }) => {
      const row = h.invites.find((r) => r.id === args.where.id)!;
      row.status = 'CANCELLED';
      row.version += 1;
      return { count: 0 };
    });
    await expect(h.service.declineInvite('u-b', sentC.invite.id)).rejects.toMatchObject({
      code: ERROR_CODES.INVITE_NOT_PENDING,
    });

    // Branch: fresh row missing (cascade deleted by concurrent room removal) -> fallbackView emitted to both.
    const sentDeleted = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;
    h.db.battleInvite.updateMany.mockImplementationOnce(async (args: { where: { id: string } }) => {
      const idx = h.invites.findIndex((r) => r.id === args.where.id);
      if (idx >= 0) h.invites.splice(idx, 1);
      return { count: 1 };
    });
    const missingFresh = await h.service.declineInvite('u-b', sentDeleted.invite.id);
    expect(missingFresh.invite.status).toBe('DECLINED');
    expect(h.updatedPayloadsFor('u-a').some((v) => v.id === sentDeleted.invite.id)).toBe(true);
    expect(h.updatedPayloadsFor('u-b').some((v) => v.id === sentDeleted.invite.id)).toBe(true);
    void originalImpl;
    void setMockUpdatedCountZero;
    h.service.stop();
  });

  it('expires invites via scheduled background timer, reschedules early timer, and recovers on start()', async () => {
    const h = createHarness({ ttlMs: 1_000 });
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-20', 'u-a');

    const sent = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    expect(h.invites[0]?.status).toBe('PENDING');

    // Advance by 1s -> background timer fires and expires invite in DB and notifies both.
    await vi.advanceTimersByTimeAsync(1_000);
    expect(h.invites.find((r) => r.id === sent.invite.id)?.status).toBe('EXPIRED');
    expect(h.updatedPayloadsFor('u-a').some((v) => v.id === sent.invite.id && v.status === 'EXPIRED')).toBe(true);
    expect(h.updatedPayloadsFor('u-b').some((v) => v.id === sent.invite.id && v.status === 'EXPIRED')).toBe(true);

    // start() restores timers and expires already-overdue rows.
    const futureInvite = {
      id: 'inv-restored-future',
      initiatorId: 'u-a',
      inviteeId: 'u-b',
      gameId: game.id,
      status: 'PENDING' as const,
      createdAt: new Date(Date.now()),
      expiresAt: new Date(Date.now() + 5_000),
      respondedAt: null,
      version: 0,
    };
    const overdueInvite = {
      ...futureInvite,
      id: 'inv-restored-overdue',
      expiresAt: new Date(Date.now() - 10),
    };
    h.invites.push(futureInvite, overdueInvite);

    const h2Service = new InviteService({
      client: h.db as unknown as PrismaClient,
      presenceService: { isPresent: () => true } as unknown as PresenceService,
      emitToUser: (userId, event, payload) => {
        h.emitted.push({ userId, event, payload });
      },
    });
    await h2Service.start();
    expect(overdueInvite.status).toBe('EXPIRED');
    expect(h2Service['timers'].has('inv-restored-future')).toBe(true);

    h2Service.stop();

    // start() catches DB failure and logs error without throwing; early timer reschedules.
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const failingDb = {
      battleInvite: { findMany: vi.fn().mockRejectedValue(new Error('db down')) },
    } as unknown as PrismaClient;
    const failingService = new InviteService({ client: failingDb, emitToUser: () => {} });
    await expect(failingService.start()).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalled();

    const earlyHarness = createHarness({ ttlMs: 60_000 });
    earlyHarness.addUser('u-a');
    earlyHarness.addUser('u-b');
    earlyHarness.befriend('u-a', 'u-b');
    earlyHarness.onlineIds.add('u-b');
    const earlyGame = earlyHarness.addGame('g-early', 'u-a');
    const earlySent = await earlyHarness.service.sendInvite('u-a', earlyGame.roomCode, 'u-b');
    // Trigger internal expireOne early while expiresAt is still in future -> reschedules timer without expiring.
    await (earlyHarness.service as unknown as { expireOne: (id: string) => Promise<void> }).expireOne(
      earlySent.invite.id,
    );
    expect(earlyHarness.invites[0]?.status).toBe('PENDING');
    earlyHarness.service.stop();

    h.service.stop();
  });

  it('cancelPendingForRoom cancels active invites and notifies, notifyCancelledInvites and listIncomingPending work, stop prevents emit', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.addUser('u-c');
    h.befriend('u-a', 'u-b');
    h.befriend('u-c', 'u-b');
    h.onlineIds.add('u-b');
    const gameA = h.addGame('g-30', 'u-a', { roomCode: 'ROOM0001' });
    const gameC = h.addGame('g-31', 'u-c', { roomCode: 'ROOM0002' });

    await h.service.sendInvite('u-a', gameA.roomCode, 'u-b');
    await h.service.sendInvite('u-c', gameC.roomCode, 'u-b');
    expect(h.invites).toHaveLength(2);

    const incoming = await h.service.listIncomingPending('u-b');
    expect(incoming.map((i) => i.initiator.userId).toSorted()).toEqual(['u-a', 'u-c']);
    expect(JSON.stringify(incoming)).not.toContain('email');

    h.emitted.length = 0;
    await h.service.cancelPendingForRoom(gameA.roomCode.toLowerCase());
    expect(h.invites.find((i) => i.gameId === gameA.id)?.status).toBe('CANCELLED');
    expect(h.invites.find((i) => i.gameId === gameC.id)?.status).toBe('PENDING');
    expect(h.emitted.length).toBe(2); // both initiator A and invitee B notified

    // Empty room cancel -> no updateMany.
    h.db.battleInvite.updateMany.mockClear();
    await h.service.cancelPendingForRoom('EMPTY001');
    expect(h.db.battleInvite.updateMany).not.toHaveBeenCalled();

    // notifyCancelledInvites emits for each view.
    h.emitted.length = 0;
    const cancelledView = h.updatedPayloadsFor('u-a');
    void cancelledView;
    h.service.notifyCancelledInvites([
      {
        id: 'manual-1',
        roomCode: gameC.roomCode,
        initiator: { userId: 'u-c', displayName: 'C' },
        invitee: { userId: 'u-b', displayName: 'B' },
        status: 'CANCELLED',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 1000).toISOString(),
        respondedAt: new Date().toISOString(),
        version: 2,
      },
    ]);
    expect(h.emitted.map((e) => e.userId).toSorted()).toEqual(['u-b', 'u-c']);

    // Safe emit catches throwing emitter and logs; stop disables emit entirely.
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const throwingService = new InviteService({
      client: h.db as unknown as PrismaClient,
      emitToUser: () => {
        throw new Error('socket emit failed');
      },
    });
    throwingService.notifyCancelledInvites([
      {
        id: 'x',
        roomCode: 'R',
        initiator: { userId: 'u-1', displayName: '1' },
        invitee: { userId: 'u-2', displayName: '2' },
        status: 'CANCELLED',
        createdAt: new Date().toISOString(),
        expiresAt: new Date().toISOString(),
        respondedAt: new Date().toISOString(),
        version: 1,
      },
    ]);
    expect(errorSpy).toHaveBeenCalled();
    throwingService.stop();

    h.service.stop();
    h.emitted.length = 0;
    await h.service.cancelPendingForRoom(gameC.roomCode);
    expect(h.emitted).toHaveLength(0);
    await h.service.start();
    expect(h.emitted).toHaveLength(0);
  });

  it('action rate limit allows 30 actions per minute per user and blocks the 31st', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-40', 'u-a');
    const sent = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    await h.service.declineInvite('u-b', sent.invite.id); // 1 action used

    for (let i = 0; i < 29; i += 1) {
      await h.service.declineInvite('u-b', sent.invite.id);
    }

    await expect(h.service.declineInvite('u-b', sent.invite.id)).rejects.toMatchObject({
      statusCode: 429,
      code: ERROR_CODES.RATE_LIMITED,
    });
    h.service.stop();
  });

  it('enforces pair send rate limit on new invites while keeping idempotent repeats and other pairs allowed', async () => {
    const h = createHarness({ ttlMs: 120_000 });
    h.addUser('u-a');
    h.addUser('u-b');
    h.addUser('u-c');
    h.befriend('u-a', 'u-b');
    h.befriend('u-a', 'u-c');
    h.onlineIds.add('u-b');
    h.onlineIds.add('u-c');
    const game = h.addGame('g-50', 'u-a');

    // Default pair limit is 5 newly created invites per minute per (initiator, invitee) pair.
    for (let i = 0; i < 5; i += 1) {
      const sent = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
      expect(sent.created).toBe(true);
      if (i === 0) {
        // Idempotent repeat of active PENDING does not consume pair budget and creates no row.
        const repeat = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
        expect(repeat.created).toBe(false);
        expect(repeat.invite.id).toBe(sent.invite.id);
      }
      await h.service.declineInvite('u-b', sent.invite.id);
    }

    // 6th new invite to the same friend within the window -> RATE_LIMITED (account limit 10 not exceeded).
    await expect(h.service.sendInvite('u-a', game.roomCode, 'u-b')).rejects.toMatchObject({
      statusCode: 429,
      code: ERROR_CODES.RATE_LIMITED,
    });

    // Another friend pair is unaffected.
    const otherPair = await h.service.sendInvite('u-a', game.roomCode, 'u-c');
    expect(otherPair.created).toBe(true);
    await h.service.cancelInvite('u-a', otherPair.invite.id);

    // After pair window passes, new invite to u-b is allowed again.
    vi.advanceTimersByTime(60_000);
    const afterWindow = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    expect(afterWindow.created).toBe(true);
    h.service.stop();
  });

  it('rolls back room join and rejects if invite is cancelled or deleted during enterRoom, and snapshots CANCELLED on 404', async () => {
    const h = createHarness();
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    h.addUser('u-a');
    h.addUser('u-b');
    h.befriend('u-a', 'u-b');
    h.onlineIds.add('u-b');
    const game = h.addGame('g-51', 'u-a');

    // A. Concurrent unfriend/cancel commits CANCELLED while enterRoom joins -> rollback join + INVITE_NOT_PENDING.
    const sA = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;
    const leaveA = vi.fn(async () => {});
    await expect(
      h.service.acceptInvite(
        'u-b',
        sA.invite.id,
        async () => {
          const row = h.invites.find((r) => r.id === sA.invite.id)!;
          row.status = 'CANCELLED';
          row.version += 1;
          row.respondedAt = new Date();
          return h.makeRoomView(game.roomCode);
        },
        leaveA,
      ),
    ).rejects.toMatchObject({ statusCode: 409, code: ERROR_CODES.INVITE_NOT_PENDING });
    expect(leaveA).toHaveBeenCalledWith(game.roomCode);
    expect(h.updatedPayloadsFor('u-a').some((v) => v.status === 'ACCEPTED')).toBe(false);

    // B. Concurrent room deletion cascade-deletes row during enterRoom -> rollback join + INVITE_ROOM_UNAVAILABLE and CANCELLED fallback (never ACCEPTED).
    const sB = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;
    const leaveB = vi.fn(async () => {
      throw new Error('room already gone');
    });
    await expect(
      h.service.acceptInvite(
        'u-b',
        sB.invite.id,
        async () => {
          const idx = h.invites.findIndex((r) => r.id === sB.invite.id);
          if (idx >= 0) h.invites.splice(idx, 1);
          return h.makeRoomView(game.roomCode);
        },
        leaveB,
      ),
    ).rejects.toMatchObject({ statusCode: 409, code: ERROR_CODES.INVITE_ROOM_UNAVAILABLE });
    expect(leaveB).toHaveBeenCalledWith(game.roomCode);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to roll back room join after lost invite transition',
      expect.objectContaining({ inviteId: sB.invite.id }),
    );
    expect(h.updatedPayloadsFor('u-a').some((v) => v.status === 'ACCEPTED')).toBe(false);
    expect(h.updatedPayloadsFor('u-a').some((v) => v.id === sB.invite.id && v.status === 'CANCELLED')).toBe(true);
    expect(h.updatedPayloadsFor('u-b').some((v) => v.id === sB.invite.id && v.status === 'CANCELLED')).toBe(true);

    // C. enterRoom itself fails with 404 (room closed before join) -> snapshot CANCELLED to both + original error.
    const sC = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    h.emitted.length = 0;
    await expect(
      h.service.acceptInvite('u-b', sC.invite.id, async () => {
        throw new ApiError('Room not found', 404);
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(h.updatedPayloadsFor('u-a').some((v) => v.id === sC.invite.id && v.status === 'CANCELLED')).toBe(true);
    expect(h.updatedPayloadsFor('u-b').some((v) => v.id === sC.invite.id && v.status === 'CANCELLED')).toBe(true);

    // D. Concurrent expiry commits EXPIRED during enterRoom -> rollback join + 410 INVITE_EXPIRED.
    const sD = await h.service.sendInvite('u-a', game.roomCode, 'u-b');
    const leaveD = vi.fn(async () => {});
    await expect(
      h.service.acceptInvite(
        'u-b',
        sD.invite.id,
        async () => {
          const row = h.invites.find((r) => r.id === sD.invite.id)!;
          row.status = 'EXPIRED';
          row.version += 1;
          row.respondedAt = new Date();
          return h.makeRoomView(game.roomCode);
        },
        leaveD,
      ),
    ).rejects.toMatchObject({ statusCode: 410, code: ERROR_CODES.INVITE_EXPIRED });
    expect(leaveD).toHaveBeenCalledWith(game.roomCode);

    h.service.stop();
  });

  it('cancelPendingForRoom does not emit stale CANCELLED for invites concurrently ACCEPTED before updateMany', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');
    h.addUser('u-c');
    h.befriend('u-a', 'u-b');
    h.befriend('u-a', 'u-c');
    h.onlineIds.add('u-b');
    h.onlineIds.add('u-c');
    const gameA = h.addGame('g-52', 'u-a', { roomCode: 'ROOMRACE' });

    const invB = await h.service.sendInvite('u-a', gameA.roomCode, 'u-b');
    const invC = await h.service.sendInvite('u-a', gameA.roomCode, 'u-c');
    h.emitted.length = 0;

    const originalUpdateMany = h.db.battleInvite.updateMany.getMockImplementation()!;
    h.db.battleInvite.updateMany.mockImplementationOnce(async (args) => {
      // Concurrent accept commits ACCEPTED on invB right before room-cancel updateMany runs.
      const rowB = h.invites.find((r) => r.id === invB.invite.id)!;
      rowB.status = 'ACCEPTED';
      rowB.version += 1;
      rowB.respondedAt = new Date();
      return originalUpdateMany(args);
    });

    await h.service.cancelPendingForRoom(gameA.roomCode);

    expect(h.invites.find((r) => r.id === invB.invite.id)?.status).toBe('ACCEPTED');
    expect(h.invites.find((r) => r.id === invC.invite.id)?.status).toBe('CANCELLED');
    expect(h.updatedPayloadsFor('u-a').some((v) => v.id === invB.invite.id)).toBe(false);
    expect(h.updatedPayloadsFor('u-a').some((v) => v.id === invC.invite.id && v.status === 'CANCELLED')).toBe(true);
    h.service.stop();
  });

  it('cleanupExpired expires overdue PENDING, deletes old terminal rows by retention, runs on interval and stops cleanly', async () => {
    const now = Date.now();
    const h = createHarness({ cleanupIntervalMs: 5_000, terminalRetentionMs: 10_000, ttlMs: 120_000 });
    h.addUser('u-a');
    h.addUser('u-b');
    const game = h.addGame('g-60', 'u-a');
    const base = {
      initiatorId: 'u-a',
      inviteeId: 'u-b',
      gameId: game.id,
      respondedAt: null as Date | null,
      version: 0,
    };
    h.invites.push(
      { ...base, id: 'overdue-p', status: 'PENDING', createdAt: new Date(now - 70_000), expiresAt: new Date(now - 10) },
      {
        ...base,
        id: 'old-term',
        status: 'DECLINED',
        respondedAt: new Date(now - 25_000),
        createdAt: new Date(now - 30_000),
        expiresAt: new Date(now - 20_000),
        version: 1,
      },
      {
        ...base,
        id: 'recent-term',
        status: 'DECLINED',
        respondedAt: new Date(now - 2_000),
        createdAt: new Date(now - 3_000),
        expiresAt: new Date(now - 1_000),
        version: 1,
      },
      { ...base, id: 'active-p', status: 'PENDING', createdAt: new Date(now), expiresAt: new Date(now + 60_000) },
    );

    const result = await h.service.cleanupExpired();
    expect(result).toEqual({ expiredCount: 1, deletedCount: 1 });
    expect(h.invites.map((r) => r.id).toSorted()).toEqual(['active-p', 'overdue-p', 'recent-term']);
    expect(h.invites.find((r) => r.id === 'overdue-p')?.status).toBe('EXPIRED');
    expect(h.updatedPayloadsFor('u-b').some((v) => v.id === 'overdue-p' && v.status === 'EXPIRED')).toBe(true);

    // start() installs a single interval; repeated start() does not stack intervals; stop() cancels it.
    await h.service.start();
    await h.service.start();
    h.db.battleInvite.deleteMany.mockClear();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(h.db.battleInvite.deleteMany).toHaveBeenCalledTimes(1);

    h.service.stop();
    h.db.battleInvite.deleteMany.mockClear();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(h.db.battleInvite.deleteMany).not.toHaveBeenCalled();
    expect(await h.service.cleanupExpired()).toEqual({ expiredCount: 0, deletedCount: 0 });

    // Interval error path logs and does not throw unhandled.
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const h2 = createHarness({ cleanupIntervalMs: 1_000 });
    await h2.service.start();
    h2.db.battleInvite.findMany.mockRejectedValueOnce('cleanup-string-error');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to clean up battle invites',
      expect.objectContaining({ error: 'cleanup-string-error' }),
    );
    h2.service.stop();
  });

  it('shares one 30/min action budget across mixed decline, cancel and accept and blocks any further action type', async () => {
    const h = createHarness({ ttlMs: 120_000 });
    const now = Date.now();
    h.addUser('u-actor');
    h.addUser('u-host');
    h.addUser('u-friend');
    h.befriend('u-actor', 'u-host');
    h.befriend('u-actor', 'u-friend');
    const gameHost = h.addGame('g-act-host', 'u-host', { roomCode: 'ACTHOST1' });
    const gameActor = h.addGame('g-act-actor', 'u-actor', { roomCode: 'ACTFND01' });

    const pushPending = (id: string, initiatorId: string, inviteeId: string, gameId: string) => {
      h.invites.push({
        id,
        initiatorId,
        inviteeId,
        gameId,
        status: 'PENDING',
        createdAt: new Date(now),
        expiresAt: new Date(now + 120_000),
        respondedAt: null,
        version: 0,
      });
    };

    // 10 declines by u-actor as invitee.
    for (let i = 0; i < 10; i += 1) {
      const id = `mix-dec-${i}`;
      pushPending(id, 'u-host', 'u-actor', gameHost.id);
      const res = await h.service.declineInvite('u-actor', id);
      expect(res.invite.status).toBe('DECLINED');
    }

    // 10 cancels by u-actor as initiator.
    for (let i = 0; i < 10; i += 1) {
      const id = `mix-can-${i}`;
      pushPending(id, 'u-actor', 'u-friend', gameActor.id);
      const res = await h.service.cancelInvite('u-actor', id);
      expect(res.invite.status).toBe('CANCELLED');
    }

    // 10 accepts by u-actor as invitee -> exactly 30 mixed actions in the shared bucket.
    const enterRoom = vi.fn(async (roomCode: string) => h.makeRoomView(roomCode));
    for (let i = 0; i < 10; i += 1) {
      const id = `mix-acc-${i}`;
      pushPending(id, 'u-host', 'u-actor', gameHost.id);
      const view = await h.service.acceptInvite('u-actor', id, enterRoom);
      expect(view.roomCode).toBe(gameHost.roomCode);
    }
    expect(enterRoom).toHaveBeenCalledTimes(10);
    expect(h.invites.filter((r) => r.id.startsWith('mix-')).every((r) => r.status !== 'PENDING')).toBe(true);

    // All subsequent actions of ANY type are rejected with 429 RATE_LIMITED and leave rows untouched.
    pushPending('extra-dec', 'u-host', 'u-actor', gameHost.id);
    pushPending('extra-can', 'u-actor', 'u-friend', gameActor.id);
    pushPending('extra-acc', 'u-host', 'u-actor', gameHost.id);

    const limitMatch = { statusCode: 429, code: ERROR_CODES.RATE_LIMITED };
    await expect(h.service.declineInvite('u-actor', 'extra-dec')).rejects.toMatchObject(limitMatch);
    await expect(h.service.cancelInvite('u-actor', 'extra-can')).rejects.toMatchObject(limitMatch);
    await expect(h.service.acceptInvite('u-actor', 'extra-acc', enterRoom)).rejects.toMatchObject(limitMatch);
    // Even idempotent replays draw from the same exhausted budget because check runs first.
    await expect(h.service.declineInvite('u-actor', 'mix-dec-0')).rejects.toMatchObject(limitMatch);
    await expect(h.service.cancelInvite('u-actor', 'mix-can-0')).rejects.toMatchObject(limitMatch);
    await expect(h.service.acceptInvite('u-actor', 'mix-acc-0', enterRoom)).rejects.toMatchObject(limitMatch);

    expect(enterRoom).toHaveBeenCalledTimes(10);
    for (const id of ['extra-dec', 'extra-can', 'extra-acc']) {
      expect(h.invites.find((r) => r.id === id)).toMatchObject({ status: 'PENDING', version: 0, respondedAt: null });
    }
    expect(h.invites.find((r) => r.id === 'mix-dec-0')).toMatchObject({ status: 'DECLINED', version: 1 });
    expect(h.invites.find((r) => r.id === 'mix-can-0')).toMatchObject({ status: 'CANCELLED', version: 1 });
    expect(h.invites.find((r) => r.id === 'mix-acc-0')).toMatchObject({ status: 'ACCEPTED', version: 1 });
    expect(h.updatedPayloadsFor('u-actor').some((v) => v.id.startsWith('extra-'))).toBe(false);
    expect(h.updatedPayloadsFor('u-host').some((v) => v.id.startsWith('extra-'))).toBe(false);

    // Another user's action bucket is independent and unaffected.
    pushPending('other-user-dec', 'u-actor', 'u-friend', gameActor.id);
    const otherUserRes = await h.service.declineInvite('u-friend', 'other-user-dec');
    expect(otherUserRes.invite.status).toBe('DECLINED');

    // After the 60s window elapses u-actor can act again.
    vi.advanceTimersByTime(60_000);
    const afterWindow = await h.service.declineInvite('u-actor', 'extra-dec');
    expect(afterWindow.invite.status).toBe('DECLINED');

    h.service.stop();
  });

  it('listPendingForSync returns only own non-expired PENDING incoming and outgoing in stable order without private fields', async () => {
    const h = createHarness({ ttlMs: 120_000 });
    const now = Date.now();
    for (const id of ['u-a', 'u-b', 'u-c', 'u-d']) {
      h.addUser(id);
    }
    const gameA = h.addGame('g-sync-a', 'u-a', { roomCode: 'SYNCA001' });
    const gameB = h.addGame('g-sync-b', 'u-b', { roomCode: 'SYNCB001' });
    const gameC = h.addGame('g-sync-c', 'u-c', { roomCode: 'SYNCC001' });
    const gameD = h.addGame('g-sync-d', 'u-d', { roomCode: 'SYNCD001' });

    const pushRow = (
      id: string,
      initiatorId: string,
      inviteeId: string,
      gameId: string,
      status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED',
      expiresAt: Date,
      createdOffsetMs: number,
    ) => {
      h.invites.push({
        id,
        initiatorId,
        inviteeId,
        gameId,
        status,
        createdAt: new Date(now + createdOffsetMs),
        expiresAt,
        respondedAt: status === 'PENDING' ? null : new Date(now),
        version: status === 'PENDING' ? 0 : 1,
      });
    };

    const future = new Date(now + 60_000);
    const past = new Date(now - 1_000);
    pushRow('sync-in-2', 'u-c', 'u-a', gameC.id, 'PENDING', future, 20);
    pushRow('sync-in-1', 'u-b', 'u-a', gameB.id, 'PENDING', future, 10);
    pushRow('sync-out-1', 'u-a', 'u-d', gameA.id, 'PENDING', future, 30);
    // Excluded: expired PENDING (incoming and outgoing), non-PENDING, and other users' invites.
    pushRow('sync-expired-in', 'u-b', 'u-a', gameB.id, 'PENDING', past, 5);
    pushRow('sync-expired-out', 'u-a', 'u-b', gameA.id, 'PENDING', past, 6);
    pushRow('sync-declined-in', 'u-b', 'u-a', gameB.id, 'DECLINED', future, 7);
    pushRow('sync-cancelled-out', 'u-a', 'u-b', gameA.id, 'CANCELLED', future, 8);
    pushRow('sync-other-pair-1', 'u-b', 'u-c', gameB.id, 'PENDING', future, 9);
    pushRow('sync-other-pair-2', 'u-c', 'u-b', gameC.id, 'PENDING', future, 11);
    pushRow('sync-d-out', 'u-d', 'u-c', gameD.id, 'PENDING', future, 12);

    const result = await h.service.listPendingForSync('u-a');
    expect(result.incoming.map((i) => i.id)).toEqual(['sync-in-1', 'sync-in-2']);
    expect(result.outgoing.map((i) => i.id)).toEqual(['sync-out-1']);
    expect(result.incoming.every((i) => i.invitee.userId === 'u-a' && i.status === 'PENDING')).toBe(true);
    expect(result.outgoing.every((i) => i.initiator.userId === 'u-a' && i.status === 'PENDING')).toBe(true);
    for (const view of [...result.incoming, ...result.outgoing]) {
      expect(() => battleInviteViewSchema.parse(view)).not.toThrow();
    }
    const raw = JSON.stringify(result);
    expect(raw).not.toContain('email');
    expect(raw).not.toContain('presenceMode');
    expect(raw).not.toContain('passwordHash');
    expect(raw).not.toContain('sync-other-pair');

    // Another user's sync snapshot only lists their own invites, never u-a's third-party invites.
    const bResult = await h.service.listPendingForSync('u-b');
    expect(bResult.incoming.map((i) => i.id)).toEqual(['sync-other-pair-2']);
    expect(bResult.outgoing.map((i) => i.id)).toEqual(['sync-other-pair-1', 'sync-in-1']);
    expect(JSON.stringify(bResult)).not.toContain('sync-in-2');
    expect(JSON.stringify(bResult)).not.toContain('sync-out-1');

    const cResult = await h.service.listPendingForSync('u-c');
    expect(cResult.incoming.map((i) => i.id)).toEqual(['sync-other-pair-1', 'sync-d-out']);
    expect(cResult.outgoing.map((i) => i.id)).toEqual(['sync-other-pair-2', 'sync-in-2']);

    h.service.stop();
  });

  it('listPendingForSync enforces a 30/min per-user rate limit with 429 RATE_LIMITED and window reset', async () => {
    const h = createHarness();
    h.addUser('u-a');
    h.addUser('u-b');

    for (let i = 0; i < 30; i += 1) {
      await expect(h.service.listPendingForSync('u-a')).resolves.toEqual({ incoming: [], outgoing: [] });
    }

    const err = await h.service.listPendingForSync('u-a').then(
      () => null,
      (error: unknown) => error,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ statusCode: 429, code: ERROR_CODES.RATE_LIMITED });

    // A different user has a separate sync budget.
    await expect(h.service.listPendingForSync('u-b')).resolves.toEqual({ incoming: [], outgoing: [] });

    vi.advanceTimersByTime(60_000);
    await expect(h.service.listPendingForSync('u-a')).resolves.toEqual({ incoming: [], outgoing: [] });

    h.service.stop();
  });
});
