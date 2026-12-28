import { ERROR_CODES, type BattleInviteView } from '@seabattle/game-protocol';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { PresenceService } from '../presence/index.js';
import type { InviteWithPartiesRecord } from './inviteSelect.js';

import { logger } from '../../logger.js';
import { InviteService } from './inviteService.js';

function rec(overrides: Record<string, unknown> = {}): InviteWithPartiesRecord {
  const base = {
    id: 'inv-edge-1',
    initiatorId: 'u-a',
    inviteeId: 'u-b',
    gameId: 'g-1',
    status: 'PENDING',
    createdAt: new Date(Date.now()),
    expiresAt: new Date(Date.now() + 30_000),
    respondedAt: null,
    version: 0,
    initiator: { id: 'u-a', displayName: 'A' },
    invitee: { id: 'u-b', displayName: 'B' },
    game: {
      id: 'g-1',
      roomCode: 'ROOM0001',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 15 * 60_000),
      player1Id: 'u-a',
      player2Id: null,
    },
  };

  return { ...base, ...overrides } as unknown as InviteWithPartiesRecord;
}

function edgeDb() {
  const db = {
    $transaction: vi.fn(async (cb: (tx: unknown) => unknown) => cb(db)),
    battleInvite: {
      findUnique: vi.fn(async () => null),
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
      create: vi.fn(async () => rec()),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    game: { findUnique: vi.fn(async () => null) },
    user: { findUnique: vi.fn(async () => null) },
    friendship: { findUnique: vi.fn(async () => ({ id: 'fs' })) },
  };
  return db;
}

const privateApi = (service: InviteService) =>
  service as unknown as {
    expireOne: (id: string) => Promise<void>;
    scheduleExpiry: (item: { id: string; expiresAt: Date }) => void;
  };

const viewSample = (overrides: Partial<BattleInviteView> = {}): BattleInviteView => ({
  id: 'inv-edge-1',
  roomCode: 'ROOM0001',
  initiator: { userId: 'u-a', displayName: 'A' },
  invitee: { userId: 'u-b', displayName: 'B' },
  status: 'CANCELLED',
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 1000).toISOString(),
  respondedAt: new Date().toISOString(),
  version: 1,
  ...overrides,
});

describe('InviteService defensive edge branches', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-28T14:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses default no-op emitter and stringifies non-Error errors in start and safeEmit', async () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});

    // emitToUser omitted -> default no-op invoked without throwing.
    const db1 = edgeDb();
    const s1 = new InviteService({ client: db1 as unknown as PrismaClient });
    s1.notifyCancelledInvites([viewSample()]);

    // start() failure with non-Error string -> String(error) branch.
    db1.battleInvite.findMany.mockRejectedValueOnce('plain-db-error-string');
    await s1.start();
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to restore pending battle invite timers',
      expect.objectContaining({ error: 'plain-db-error-string' }),
    );

    // safeEmit failure with non-Error string -> String(error) branch.
    const s2 = new InviteService({
      client: db1 as unknown as PrismaClient,
      emitToUser: () => {
        throw 'emit-string-failure';
      },
    });
    s2.notifyCancelledInvites([viewSample()]);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to emit battle invite socket event',
      expect.objectContaining({ error: 'emit-string-failure' }),
    );
  });

  it('computes expiresAt from ttlMs when room has null expiresAt', async () => {
    const db = edgeDb();
    db.game.findUnique.mockResolvedValueOnce({
      id: 'g-null',
      roomCode: 'ROOMNULL',
      player1Id: 'u-a',
      player2Id: null,
      status: 'PENDING',
      expiresAt: null,
    } as never);
    db.user.findUnique.mockResolvedValueOnce({
      id: 'u-b',
      emailVerifiedAt: new Date(),
      presenceMode: 'AUTO',
    } as never);

    const presence = { isPresent: () => true } as unknown as PresenceService;
    const emitted: unknown[] = [];
    const service = new InviteService({
      client: db as unknown as PrismaClient,
      presenceService: presence,
      emitToUser: (_u, _e, payload) => emitted.push(payload),
      ttlMs: 12_345,
    });

    const createdRow = rec({ gameId: 'g-null' });
    (createdRow.game as { expiresAt: Date | null }).expiresAt = null;
    (createdRow.game as { roomCode: string }).roomCode = 'ROOMNULL';
    db.battleInvite.create.mockResolvedValueOnce(createdRow);
    db.battleInvite.create.mockImplementationOnce(async (args: { data: { expiresAt: Date } }) => {
      expect(args.data.expiresAt.getTime()).toBe(Date.now() + 12_345);
      return createdRow;
    });

    const sent = await service.sendInvite('u-a', 'roomnull', 'u-b');
    expect(sent.created).toBe(true);
    expect(emitted).toHaveLength(1);
    service.stop();
  });

  it('transitions PENDING but overdue invites to EXPIRED inside accept and decline/finishDecision (timer not fired yet)', async () => {
    const db = edgeDb();
    const clock = Date.now();
    const service = new InviteService({
      client: db as unknown as PrismaClient,
      nowMs: () => clock,
      emitToUser: () => {},
    });

    // accept branch (lines 250-252): findUnique #1 returns PENDING overdue, #2 (after updateMany) returns EXPIRED fresh.
    const overdueRec = rec({ status: 'PENDING', expiresAt: new Date(clock - 5) });
    const freshExpired = rec({
      status: 'EXPIRED',
      expiresAt: overdueRec.expiresAt,
      respondedAt: new Date(clock),
      version: 1,
    });
    db.battleInvite.findUnique.mockReset().mockResolvedValueOnce(overdueRec).mockResolvedValueOnce(freshExpired);
    await expect(
      service.acceptInvite('u-b', overdueRec.id, async () => {
        throw new Error('enterRoom must not be called');
      }),
    ).rejects.toMatchObject({ statusCode: 410, code: ERROR_CODES.INVITE_EXPIRED });
    expect(db.battleInvite.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'EXPIRED' }) }),
    );

    // finishDecision branch (lines 399-401): decline on PENDING overdue without timer having fired.
    db.battleInvite.findUnique.mockReset().mockResolvedValueOnce(overdueRec).mockResolvedValueOnce(freshExpired);
    await expect(service.declineInvite('u-b', overdueRec.id)).rejects.toMatchObject({
      statusCode: 410,
      code: ERROR_CODES.INVITE_EXPIRED,
    });

    service.stop();
  });

  it('accept throws INVITE_NOT_PENDING when CAS lost and committed invite is CANCELLED (concurrent unfriend)', async () => {
    const db = edgeDb();
    const pendingRec = rec({ status: 'PENDING' });
    const cancelledRec = rec({ status: 'CANCELLED', version: 1 });
    db.battleInvite.findUnique.mockReset().mockResolvedValueOnce(pendingRec).mockResolvedValueOnce(cancelledRec);
    db.battleInvite.updateMany.mockResolvedValueOnce({ count: 0 });

    const service = new InviteService({ client: db as unknown as PrismaClient, emitToUser: () => {} });
    const enterRoom = vi.fn(async (code: string) => ({
      roomCode: code,
      status: 'PENDING' as const,
      players: [],
      winnerId: null,
      startedAt: null,
      finishedAt: null,
      expiresAt: null,
      game: null,
      placement: null,
    }));

    await expect(service.acceptInvite('u-b', pendingRec.id, enterRoom)).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.INVITE_NOT_PENDING,
    });
    service.stop();
  });

  it('covers expireOne guards, timer callback error logging, scheduleExpiry stopped guard and safeEmit stopped guard', async () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const db = edgeDb();
    const service = new InviteService({ client: db as unknown as PrismaClient, emitToUser: () => {} });
    const priv = privateApi(service);

    // expireOne on missing row and non-PENDING row.
    db.battleInvite.findUnique.mockResolvedValueOnce(null);
    await priv.expireOne('missing-id');
    db.battleInvite.findUnique.mockResolvedValueOnce(rec({ status: 'DECLINED' }));
    await priv.expireOne('already-declined');

    // Timer fires and expireOne rejects with non-Error value -> timer catch logs via logger.error.
    priv.scheduleExpiry({ id: 'inv-timer-err', expiresAt: new Date(Date.now() + 50) });
    db.battleInvite.findUnique.mockReset().mockRejectedValueOnce('timer-failure-string');
    await vi.advanceTimersByTimeAsync(80);
    await Promise.resolve();
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to expire battle invite by timer',
      expect.objectContaining({ inviteId: 'inv-timer-err', error: 'timer-failure-string' }),
    );

    // stop() disables expireOne, scheduleExpiry and safeEmit.
    service.stop();
    const findUniqueBefore = db.battleInvite.findUnique.mock.calls.length;
    await priv.expireOne('any');
    expect(db.battleInvite.findUnique.mock.calls.length).toBe(findUniqueBefore);
    priv.scheduleExpiry({ id: 'x', expiresAt: new Date(Date.now() + 1000) });
    service.notifyCancelledInvites([viewSample()]);
  });
});
