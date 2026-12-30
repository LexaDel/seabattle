import { describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '../../generated/prisma/client.js';
import type { LegacyGameRecord } from '../analytics/gameAudit/index.js';
import type { BackfillCheckpointState, ExistingMatchRecord, LegacyMatchPlan } from './index.js';

import {
  BACKFILL_CHECKPOINT_STATUSES,
  createLegacyMatchPlan,
  createPrismaBackfillStore,
  createPrismaReconciliationSource,
} from './index.js';

const finishedAt = new Date('2026-12-28T10:05:00.000Z');
const startedAt = new Date('2026-12-28T10:00:00.000Z');

function gameRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'g1',
    status: 'FINISHED',
    player1Id: 'u1',
    player2Id: 'u2',
    winnerId: 'u1',
    startedAt,
    finishedAt,
    ...overrides,
  };
}

function checkpointState(overrides: Partial<BackfillCheckpointState> = {}): BackfillCheckpointState {
  return {
    jobName: 'matches-backfill',
    cursor: 'g5',
    status: 'RUNNING',
    batchSize: 500,
    processed: 10,
    skipped: 4,
    conflicts: 1,
    startedAt,
    finishedAt: null,
    lastError: null,
    ...overrides,
  };
}

function legacyMatchPlan(): LegacyMatchPlan {
  const plan = createLegacyMatchPlan(gameRow() as LegacyGameRecord, new Date('2026-12-28T12:00:00.000Z'));

  if (plan.category !== 'eligible') {
    throw new Error('Expected eligible plan');
  }

  return plan.match;
}

function createStoreMocks() {
  const tx = {
    game: { findMany: vi.fn() },
    match: { findMany: vi.fn(), create: vi.fn() },
    backfillCheckpoint: { upsert: vi.fn() },
  };
  const transactionMock = vi.fn(
    async (operation: (txArg: unknown) => Promise<unknown>, _options?: { maxWait?: number; timeout?: number }) =>
      operation(tx),
  );
  const client = {
    backfillCheckpoint: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: transactionMock,
  };

  return {
    tx,
    transactionMock,
    client,
    prisma: client as unknown as PrismaClient,
  };
}

function createReconciliationMocks() {
  const client = {
    game: { findMany: vi.fn() },
    match: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
  };

  return {
    client,
    prisma: client as unknown as PrismaClient,
  };
}

describe('createPrismaBackfillStore', () => {
  it('exports checkpoint statuses and reads a checkpoint or null', async () => {
    const mocks = createStoreMocks();
    const store = createPrismaBackfillStore(mocks.prisma);

    expect(BACKFILL_CHECKPOINT_STATUSES).toEqual(['IDLE', 'RUNNING', 'COMPLETED', 'FAILED']);

    mocks.client.backfillCheckpoint.findUnique.mockResolvedValueOnce(null);
    await expect(store.getCheckpoint('matches-backfill')).resolves.toBeNull();
    expect(mocks.client.backfillCheckpoint.findUnique).toHaveBeenCalledWith({
      where: { jobName: 'matches-backfill' },
    });

    const state = checkpointState();
    mocks.client.backfillCheckpoint.findUnique.mockResolvedValueOnce({
      ...state,
      updatedAt: new Date('2026-12-28T10:02:00.000Z'),
    });
    await expect(store.getCheckpoint(state.jobName)).resolves.toEqual(state);
  });

  it('rejects an unknown persisted checkpoint status', async () => {
    const mocks = createStoreMocks();
    const store = createPrismaBackfillStore(mocks.prisma);

    mocks.client.backfillCheckpoint.findUnique.mockResolvedValueOnce(
      checkpointState({ status: 'BROKEN' as BackfillCheckpointState['status'] }),
    );

    await expect(store.getCheckpoint('matches-backfill')).rejects.toThrow('Unknown backfill checkpoint status');
  });

  it('upserts checkpoints outside transactions with create and update payloads', async () => {
    const mocks = createStoreMocks();
    const store = createPrismaBackfillStore(mocks.prisma);
    const checkpoint = checkpointState({ status: 'COMPLETED', finishedAt, lastError: null });

    await store.saveCheckpoint(checkpoint);

    const expectedData = {
      cursor: checkpoint.cursor,
      status: checkpoint.status,
      batchSize: checkpoint.batchSize,
      processed: checkpoint.processed,
      skipped: checkpoint.skipped,
      conflicts: checkpoint.conflicts,
      startedAt: checkpoint.startedAt,
      finishedAt: checkpoint.finishedAt,
      lastError: checkpoint.lastError,
    };

    expect(mocks.client.backfillCheckpoint.upsert).toHaveBeenCalledWith({
      where: { jobName: checkpoint.jobName },
      create: { jobName: checkpoint.jobName, ...expectedData },
      update: expectedData,
    });
  });

  it('runs transaction operations with bounded transaction options and maps batch games', async () => {
    const mocks = createStoreMocks();
    const store = createPrismaBackfillStore(mocks.prisma);

    mocks.tx.game.findMany
      .mockResolvedValueOnce([gameRow()])
      .mockResolvedValueOnce([gameRow({ id: 'g2' })])
      .mockResolvedValueOnce([gameRow({ id: 'g3', status: 'INVALID' })]);

    const result = await store.runBatchTransaction(async (tx) => {
      const first = await tx.fetchGamesBatch(null, 25);
      const second = await tx.fetchGamesBatch('g1', 10);
      let errorMessage: string | null = null;

      try {
        await tx.fetchGamesBatch('g2', 10);
      } catch (error) {
        errorMessage = error instanceof Error ? error.message : String(error);
      }

      return { first, second, errorMessage };
    });

    expect(mocks.transactionMock.mock.calls[0]?.[1]).toEqual({ maxWait: 5_000, timeout: 30_000 });
    expect(mocks.tx.game.findMany.mock.calls[0]?.[0]).toMatchObject({
      where: undefined,
      orderBy: { id: 'asc' },
      take: 25,
    });
    expect(mocks.tx.game.findMany.mock.calls[1]?.[0]).toMatchObject({
      where: { id: { gt: 'g1' } },
      take: 10,
    });
    expect(result.first).toEqual([
      {
        id: 'g1',
        status: 'FINISHED',
        player1Id: 'u1',
        player2Id: 'u2',
        winnerId: 'u1',
        startedAt,
        finishedAt,
      },
    ]);
    expect(result.second[0]?.id).toBe('g2');
    expect(result.errorMessage).toBe('Unexpected game status: INVALID');
  });

  it('finds existing matches by gameIds in one query and maps participants', async () => {
    const mocks = createStoreMocks();
    const store = createPrismaBackfillStore(mocks.prisma);

    mocks.tx.match.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: 'm1',
        gameId: 'g1',
        mode: 'ONLINE',
        status: 'FINISHED',
        source: 'LIVE',
        startedAt,
        finishedAt,
        durationSec: 300,
        dataVersion: 1,
        participants: [
          { userId: 'u1', side: 'PLAYER1', result: 'WIN' },
          { userId: 'u2', side: 'PLAYER2', result: 'LOSS' },
        ],
      },
    ]);

    await store.runBatchTransaction(async (tx) => {
      await expect(tx.findMatchesByGameIds(['missing'])).resolves.toEqual([]);
      const found = await tx.findMatchesByGameIds(['g1']);

      expect(found).toEqual<ExistingMatchRecord[]>([
        {
          id: 'm1',
          gameId: 'g1',
          mode: 'ONLINE',
          status: 'FINISHED',
          source: 'LIVE',
          startedAt,
          finishedAt,
          durationSec: 300,
          dataVersion: 1,
          participants: [
            { userId: 'u1', side: 'PLAYER1', result: 'WIN' },
            { userId: 'u2', side: 'PLAYER2', result: 'LOSS' },
          ],
        },
      ]);
    });

    expect(mocks.tx.match.findMany.mock.calls[0]?.[0]).toMatchObject({
      where: { gameId: { in: ['missing'] }, mode: 'ONLINE' },
    });
    expect(mocks.tx.match.findMany.mock.calls[1]?.[0]).toMatchObject({
      where: { gameId: { in: ['g1'] }, mode: 'ONLINE' },
    });
  });

  it('creates legacy matches with nested participants and null legacy fields', async () => {
    const mocks = createStoreMocks();
    const store = createPrismaBackfillStore(mocks.prisma);
    const plan = legacyMatchPlan();
    const checkpoint = checkpointState({ status: 'IDLE' });

    mocks.tx.match.create.mockResolvedValueOnce({});
    mocks.tx.backfillCheckpoint.upsert.mockResolvedValueOnce({});

    await store.runBatchTransaction(async (tx) => {
      await tx.createLegacyMatch(plan);
      await tx.saveCheckpoint(checkpoint);
    });

    expect(mocks.tx.match.create).toHaveBeenCalledTimes(1);
    const createArgs = mocks.tx.match.create.mock.calls[0]?.[0] as {
      data: Record<string, unknown> & {
        game: { connect: { id: string } };
        participants: {
          create: Array<Record<string, unknown> & { user: { connect: { id: string } } }>;
        };
      };
    };

    expect(createArgs.data.game).toEqual({ connect: { id: 'g1' } });
    expect(createArgs.data).toMatchObject({
      mode: 'ONLINE',
      status: 'FINISHED',
      startedAt,
      finishedAt,
      durationSec: 300,
      dataVersion: 1,
      source: 'BACKFILL',
    });
    expect(createArgs.data.participants.create).toHaveLength(2);
    expect(createArgs.data.participants.create[0]).toMatchObject({
      user: { connect: { id: 'u1' } },
      side: 'PLAYER1',
      result: 'WIN',
      shots: null,
      hits: null,
      misses: null,
      ratingEligible: false,
      ratingBefore: null,
      ratingAfter: null,
      ratingDelta: null,
      finishedAt,
      hasShots: false,
      hasShipStats: false,
      hasBoards: false,
      hasRating: false,
    });
    expect(createArgs.data.participants.create[1]?.user).toEqual({ connect: { id: 'u2' } });
    expect(mocks.tx.backfillCheckpoint.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { jobName: checkpoint.jobName } }),
    );
    expect(mocks.client.backfillCheckpoint.upsert).not.toHaveBeenCalled();
  });
});

describe('createPrismaReconciliationSource', () => {
  it('reads games in PK batches and maps match presence', async () => {
    const mocks = createReconciliationMocks();
    const source = createPrismaReconciliationSource(mocks.prisma);

    mocks.client.game.findMany
      .mockResolvedValueOnce([
        { ...gameRow(), match: { id: 'm1' } },
        { ...gameRow({ id: 'g2' }), match: null },
      ])
      .mockResolvedValueOnce([{ ...gameRow({ id: 'g3' }), match: null }])
      .mockResolvedValueOnce([{ ...gameRow({ id: 'g4', status: 'BAD' }), match: null }]);

    const first = await source.readGamesBatch(null, 10);
    await source.readGamesBatch('g1', 5);

    expect(first.map(({ id, hasMatch }) => ({ id, hasMatch }))).toEqual([
      { id: 'g1', hasMatch: true },
      { id: 'g2', hasMatch: false },
    ]);
    expect(mocks.client.game.findMany.mock.calls[0]?.[0]).toMatchObject({
      where: undefined,
      orderBy: { id: 'asc' },
      take: 10,
    });
    expect(mocks.client.game.findMany.mock.calls[1]?.[0]).toMatchObject({
      where: { id: { gt: 'g1' } },
      take: 5,
    });
    await expect(source.readGamesBatch('g3', 5)).rejects.toThrow('Unexpected game status: BAD');
  });

  it('reads matches with nested reconciliation fields and supports cursors', async () => {
    const mocks = createReconciliationMocks();
    const source = createPrismaReconciliationSource(mocks.prisma);

    mocks.client.match.findMany
      .mockResolvedValueOnce([
        {
          id: 'm1',
          gameId: 'g1',
          mode: 'ONLINE',
          status: 'FINISHED',
          startedAt,
          finishedAt,
          durationSec: 300,
          dataVersion: 1,
          source: 'LIVE',
          game: gameRow(),
          participants: [
            {
              userId: 'u1',
              side: 'PLAYER1',
              result: 'WIN',
              shots: 3,
              hits: 1,
              misses: 2,
              ratingEligible: true,
              ratingBefore: 1000,
              ratingAfter: 1016,
              ratingDelta: 16,
              finishedAt,
              hasShots: true,
              hasShipStats: true,
              hasBoards: true,
              hasRating: true,
              shipStats: [{ shipSize: 1 }, { shipSize: 4 }],
              snapshot: { fieldOwnerSide: 'PLAYER1', schemaVersion: 1 },
            },
            {
              userId: 'u2',
              side: 'PLAYER2',
              result: 'LOSS',
              shots: null,
              hits: null,
              misses: null,
              ratingEligible: false,
              ratingBefore: null,
              ratingAfter: null,
              ratingDelta: null,
              finishedAt,
              hasShots: false,
              hasShipStats: false,
              hasBoards: false,
              hasRating: false,
              shipStats: [],
              snapshot: null,
            },
          ],
          ratingChanges: [
            { userId: 'u1', before: 1000, delta: 16, after: 1016 },
            { userId: 'u2', before: 1000, delta: -16, after: 984 },
          ],
        },
      ])
      .mockResolvedValueOnce([]);

    const matches = await source.readMatchesBatch(null, 20);
    const empty = await source.readMatchesBatch('m1', 5);

    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({
      id: 'm1',
      gameId: 'g1',
      mode: 'ONLINE',
      status: 'FINISHED',
      source: 'LIVE',
      durationSec: 300,
      game: { id: 'g1', status: 'FINISHED', winnerId: 'u1' },
      ratingChanges: [
        { userId: 'u1', before: 1000, delta: 16, after: 1016 },
        { userId: 'u2', before: 1000, delta: -16, after: 984 },
      ],
    });
    expect(matches[0]?.participants[0]).toMatchObject({
      shipStatSizes: [1, 4],
      snapshot: { fieldOwnerSide: 'PLAYER1', schemaVersion: 1 },
    });
    expect(matches[0]?.participants[1]).toMatchObject({
      shipStatSizes: [],
      snapshot: null,
      shots: null,
    });
    expect(mocks.client.match.findMany.mock.calls[0]?.[0]).toMatchObject({
      where: { mode: 'ONLINE' },
      orderBy: { id: 'asc' },
      take: 20,
    });
    expect(mocks.client.match.findMany.mock.calls[1]?.[0]).toMatchObject({
      where: { mode: 'ONLINE', id: { gt: 'm1' } },
      take: 5,
    });
    expect(empty).toEqual([]);
  });

  it('reads users with cursor pagination', async () => {
    const mocks = createReconciliationMocks();
    const source = createPrismaReconciliationSource(mocks.prisma);

    mocks.client.user.findMany
      .mockResolvedValueOnce([
        { id: 'u1', wins: 3, losses: 1 },
        { id: 'u2', wins: 1, losses: 3 },
      ])
      .mockResolvedValueOnce([]);

    const users = await source.readUsersBatch(null, 50);
    const empty = await source.readUsersBatch('u2', 50);

    expect(users).toEqual([
      { id: 'u1', wins: 3, losses: 1 },
      { id: 'u2', wins: 1, losses: 3 },
    ]);
    expect(mocks.client.user.findMany.mock.calls[0]?.[0]).toMatchObject({
      where: undefined,
      orderBy: { id: 'asc' },
      take: 50,
    });
    expect(mocks.client.user.findMany.mock.calls[1]?.[0]).toMatchObject({
      where: { id: { gt: 'u2' } },
      take: 50,
    });
    expect(empty).toEqual([]);
  });
});
