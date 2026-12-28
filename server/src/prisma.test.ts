import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackfillStore, BackfillTransaction } from './services/backfill/index.js';
import type { LiveMatchData } from './services/game/liveMatch.js';

import { prisma } from './prisma.js';
import {
  createPrismaBackfillStore,
  createPrismaReconciliationSource,
  runBackfill,
  runBackfillDryRun,
  runBackfillReconciliation,
} from './services/backfill/index.js';
import { finishGame } from './services/game/game.service.js';

function makeLiveMatchData(): LiveMatchData {
  const cells: Array<{ x: number; y: number; state: 'empty'; shipId: null }> = [];

  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      cells.push({ x, y, state: 'empty' as const, shipId: null });
    }
  }

  const createSide = (): LiveMatchData['player1'] => ({
    shots: 2,
    hits: 1,
    misses: 1,
    shipStats: [1, 2, 3, 4].map((shipSize) => ({ shipSize, count: 0 })),
    board: {
      version: 1,
      fieldSize: 10,
      cells: cells.map((cell) => ({ ...cell })),
      ships: [],
    },
  });

  return { player1: createSide(), player2: createSide() };
}

async function createUser(suffix: string, counters: { wins?: number; losses?: number } = {}) {
  return prisma.user.create({
    data: {
      email: `it-${suffix}@example.com`,
      passwordHash: 'hash',
      displayName: `it-${suffix}`,
      emailVerifiedAt: new Date(),
      wins: counters.wins ?? 0,
      losses: counters.losses ?? 0,
    },
  });
}

describe('prisma', () => {
  beforeEach(async () => {
    await prisma.$transaction([
      prisma.backfillCheckpoint.deleteMany(),
      prisma.match.deleteMany(),
      prisma.game.deleteMany(),
      prisma.ratingState.deleteMany(),
      prisma.emailToken.deleteMany(),
      prisma.session.deleteMany(),
      prisma.user.deleteMany(),
    ]);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('connects to the database and performs basic CRUD', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'alice@example.com',
        passwordHash: 'hash',
        displayName: 'Alice',
      },
    });

    expect(user.email).toBe('alice@example.com');
    expect(user.displayName).toBe('Alice');
    expect(user.wins).toBe(0);
    expect(user.losses).toBe(0);

    const found = await prisma.user.findUnique({
      where: { email: 'alice@example.com' },
    });

    expect(found).not.toBeNull();
    expect(found?.displayName).toBe('Alice');
  });

  it('enforces unique constraints', async () => {
    await prisma.user.create({
      data: {
        email: 'bob@example.com',
        passwordHash: 'hash',
        displayName: 'Bob',
      },
    });

    await expect(
      prisma.user.create({
        data: {
          email: 'bob@example.com',
          passwordHash: 'hash2',
          displayName: 'Bob2',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.user.create({
        data: {
          email: 'bob2@example.com',
          passwordHash: 'hash2',
          displayName: 'Bob',
        },
      }),
    ).rejects.toThrow();
  });

  it('does not attach the Prisma client to globalThis in production', async () => {
    const globalForPrisma = globalThis as unknown as { prisma?: typeof prisma };
    const previous = globalForPrisma.prisma;
    delete globalForPrisma.prisma;

    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    vi.resetModules();

    const { prisma: productionPrisma } = await import('./prisma.js');

    expect(productionPrisma).toBeDefined();
    expect(globalForPrisma.prisma).toBeUndefined();

    process.env.NODE_ENV = originalNodeEnv;
    if (previous) {
      globalForPrisma.prisma = previous;
    }
  });

  it('runs dry-run, backfill crash/resume, idempotent reruns, and reconciliation in PostgreSQL', async () => {
    const fixedNow = new Date('2026-12-29T12:00:00.000Z');
    const startedAt = new Date('2026-12-01T10:00:00.000Z');
    const finishedAt = new Date('2026-12-01T10:05:00.000Z');
    const userA = await createUser('bf-a', { wins: 3, losses: 0 });
    const userB = await createUser('bf-b', { wins: 0, losses: 3 });

    await prisma.game.createMany({
      data: [
        {
          id: 'bf-01',
          roomCode: 'RC-bf-01',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FINISHED',
          winnerId: userA.id,
          startedAt,
          finishedAt,
        },
        {
          id: 'bf-02',
          roomCode: 'RC-bf-02',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FORFEITED',
          winnerId: userA.id,
          startedAt,
          finishedAt,
        },
        {
          id: 'bf-03',
          roomCode: 'RC-bf-03',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FINISHED',
          winnerId: userA.id,
          startedAt: null,
          finishedAt,
        },
        {
          id: 'bf-04',
          roomCode: 'RC-bf-04',
          player1Id: userA.id,
          player2Id: null,
          status: 'PENDING',
          winnerId: null,
          startedAt: null,
          finishedAt: null,
        },
        {
          id: 'bf-05',
          roomCode: 'RC-bf-05',
          player1Id: userA.id,
          player2Id: userB.id,
          status: 'FINISHED',
          winnerId: null,
          startedAt,
          finishedAt,
        },
        {
          id: 'bf-06',
          roomCode: 'RC-bf-06',
          player1Id: userA.id,
          player2Id: userA.id,
          status: 'FINISHED',
          winnerId: userA.id,
          startedAt,
          finishedAt,
        },
      ],
    });

    const dryRun = await runBackfillDryRun(
      {
        readBatch: async (cursor, limit) =>
          prisma.game.findMany({
            where: cursor === null ? undefined : { id: { gt: cursor } },
            orderBy: { id: 'asc' },
            take: limit,
            select: {
              id: true,
              status: true,
              player1Id: true,
              player2Id: true,
              winnerId: true,
              startedAt: true,
              finishedAt: true,
            },
          }),
      },
      { batchSize: 2, now: fixedNow },
    );

    expect(dryRun.readOnly).toBe(true);
    expect(dryRun.classification).toEqual({
      eligible: 3,
      skipUnfinished: 1,
      skipIncomplete: 1,
      conflict: 1,
    });
    expect(dryRun.batchesProcessed).toBe(3);
    expect(await prisma.match.count()).toBe(0);

    const store = createPrismaBackfillStore(prisma);
    let crashNextBatch = true;
    const flakyStore: BackfillStore = {
      getCheckpoint: (jobName) => store.getCheckpoint(jobName),
      saveCheckpoint: (checkpoint) => store.saveCheckpoint(checkpoint),
      runBatchTransaction: <T>(operation: (tx: BackfillTransaction) => Promise<T>): Promise<T> =>
        store.runBatchTransaction(async (tx) => {
          const result = await operation(tx);

          if (crashNextBatch) {
            crashNextBatch = false;
            throw new Error('Injected mid-batch failure');
          }

          return result;
        }),
    };

    const failed = await runBackfill(flakyStore, {
      batchSize: 2,
      maxRetries: 0,
      now: () => fixedNow,
    });

    expect(failed.status).toBe('FAILED');
    expect(failed.checkpoint.lastError).toBe('Error');
    expect(failed.checkpoint.cursor).toBeNull();
    expect(await prisma.match.count()).toBe(0);

    const resumed = await runBackfill(store, {
      batchSize: 2,
      maxRetries: 1,
      retryDelayMs: 1,
      sleep: async () => {},
      now: () => fixedNow,
    });

    expect(resumed.status).toBe('COMPLETED');
    expect(resumed.checkpoint).toMatchObject({
      status: 'COMPLETED',
      processed: 3,
      skipped: 2,
      conflicts: 1,
      lastError: null,
    });

    const persistedUsers = await prisma.user.findMany({
      where: { id: { in: [userA.id, userB.id] } },
      orderBy: { id: 'asc' },
    });
    const userACounters = persistedUsers.find((user) => user.id === userA.id);
    const userBCounters = persistedUsers.find((user) => user.id === userB.id);

    expect(userACounters).toMatchObject({ wins: 3, losses: 0 });
    expect(userBCounters).toMatchObject({ wins: 0, losses: 3 });

    const backfillMatches = await prisma.match.findMany({
      where: { source: 'BACKFILL' },
      include: {
        participants: {
          include: { shipStats: true, snapshot: true },
        },
        ratingChanges: true,
      },
    });

    expect(backfillMatches).toHaveLength(3);

    for (const match of backfillMatches) {
      expect(match.participants).toHaveLength(2);
      expect(match.ratingChanges).toHaveLength(0);

      for (const participant of match.participants) {
        expect(participant).toMatchObject({
          shots: null,
          hits: null,
          misses: null,
          ratingEligible: false,
          ratingBefore: null,
          ratingAfter: null,
          ratingDelta: null,
          hasShots: false,
          hasShipStats: false,
          hasBoards: false,
          hasRating: false,
        });
        expect(participant.shipStats).toHaveLength(0);
        expect(participant.snapshot).toBeNull();
      }
    }

    const withoutStart = backfillMatches.find((match) => match.gameId === 'bf-03');
    expect(withoutStart).toMatchObject({ startedAt: null, durationSec: null, status: 'FINISHED' });
    expect(await prisma.ratingState.count()).toBe(0);

    const repeated = await runBackfill(store, { batchSize: 2, now: () => fixedNow });
    expect(repeated.status).toBe('COMPLETED');
    expect(repeated.totals.processed).toBe(0);
    expect(await prisma.match.count()).toBe(3);

    const restarted = await runBackfill(store, {
      batchSize: 2,
      restart: true,
      now: () => fixedNow,
    });
    expect(restarted.status).toBe('COMPLETED');
    expect(restarted.totals.processed).toBe(0);
    expect(restarted.totals.reasons.existing_backfill_match).toBe(3);
    expect(await prisma.match.count()).toBe(3);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 2,
      now: fixedNow,
    });

    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
    expect(reconciliation.usersCounters).toMatchObject({
      usersTotalWins: 3,
      usersTotalLosses: 3,
      historyTotalWins: 3,
      historyTotalLosses: 3,
      winsDelta: 0,
      lossesDelta: 0,
    });

    await prisma.user.update({
      where: { id: userA.id },
      data: { wins: { increment: 1 } },
    });

    const drifted = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 2,
      now: fixedNow,
    });

    expect(drifted.ok).toBe(false);
    expect(drifted.invariants.usersCountersMatchHistory).toBe(false);
    expect(drifted.usersCounters.winsDelta).toBe(1);
  });

  it('handles parallel live completion during backfill without duplicates or counter drift', async () => {
    const startedAt = new Date('2026-12-01T10:00:00.000Z');
    const finishedAt = new Date('2026-12-01T10:05:00.000Z');
    const userA = await createUser('par-a', { wins: 1, losses: 0 });
    const userB = await createUser('par-b', { wins: 0, losses: 1 });

    await prisma.game.create({
      data: {
        id: 'par-legacy',
        roomCode: 'RC-par-legacy',
        player1Id: userA.id,
        player2Id: userB.id,
        status: 'FINISHED',
        winnerId: userA.id,
        startedAt,
        finishedAt,
      },
    });

    const liveGame = await prisma.game.create({
      data: {
        id: 'par-live',
        roomCode: 'RC-par-live',
        player1Id: userA.id,
        player2Id: userB.id,
        status: 'IN_PROGRESS',
        startedAt: new Date(Date.now() - 60_000),
        expiresAt: new Date(Date.now() + 600_000),
      },
    });

    const store = createPrismaBackfillStore(prisma);
    const [backfillReport, finishedGame] = await Promise.all([
      runBackfill(store, {
        batchSize: 1,
        maxRetries: 3,
        retryDelayMs: 5,
      }),
      finishGame(liveGame.id, userA.id, makeLiveMatchData()),
    ]);

    expect(backfillReport.status).toBe('COMPLETED');
    expect(finishedGame.status).toBe('FINISHED');
    expect(await prisma.match.count()).toBe(2);
    expect(await prisma.match.count({ where: { source: 'LIVE' } })).toBe(1);
    expect(await prisma.match.count({ where: { source: 'BACKFILL' } })).toBe(1);
    expect(await prisma.matchShipStat.count()).toBe(8);
    expect(await prisma.matchBoardSnapshot.count()).toBe(2);
    expect(await prisma.ratingChange.count()).toBe(2);

    const persistedA = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    const persistedB = await prisma.user.findUniqueOrThrow({ where: { id: userB.id } });
    expect(persistedA.wins).toBe(2);
    expect(persistedB.losses).toBe(2);

    const ratingA = await prisma.ratingState.findUniqueOrThrow({ where: { userId: userA.id } });
    const ratingB = await prisma.ratingState.findUniqueOrThrow({ where: { userId: userB.id } });
    expect(ratingA.rating).toBeGreaterThan(ratingB.rating);
    expect(ratingA.rating + ratingB.rating).toBe(2000);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), { batchSize: 1 });

    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
  });
});
