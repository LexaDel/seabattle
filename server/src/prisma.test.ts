import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackfillStore, BackfillTransaction, LegacyGameBatchSource } from './services/backfill/index.js';
import type { LiveMatchData } from './services/game/liveMatch.js';

import { PrismaClient, type Prisma } from './generated/prisma/client.js';
import { prisma } from './prisma.js';
import { getExtendedStats } from './services/analytics/extendedStats/getExtendedStats.js';
import { getMatchDetail, getMatchHistory } from './services/analytics/history/index.js';
import {
  createPrismaBackfillStore,
  createPrismaReconciliationSource,
  runBackfill,
  runBackfillDryRun,
  runBackfillReconciliation,
} from './services/backfill/index.js';
import { finishGame, surrenderGame } from './services/game/game.service.js';
import { getRatingLeaderboard } from './services/rating/getRatingLeaderboard.js';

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

function createGameDryRunSource(): LegacyGameBatchSource {
  return {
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
  };
}

function makeRichBoardJson(): Prisma.InputJsonValue {
  const cells: Array<{ x: number; y: number; state: string; shipId: number | null }> = [];

  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      let state = 'empty';
      let shipId: number | null = null;

      if (y === 0 && x < 2) {
        state = 'sunk';
        shipId = 1;
      } else if (y === 1 && x < 3) {
        shipId = 2;
        state = x === 0 ? 'hit' : 'empty';
      } else if (x === 5 && y === 5) {
        state = 'miss';
      }

      cells.push({ x, y, state, shipId });
    }
  }

  return {
    version: 1,
    fieldSize: 10,
    cells,
    ships: [
      {
        id: 1,
        size: 2,
        sunk: true,
        cells: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
      },
      {
        id: 2,
        size: 3,
        sunk: false,
        cells: [
          { x: 0, y: 1 },
          { x: 1, y: 1 },
          { x: 2, y: 1 },
        ],
      },
    ],
  } as unknown as Prisma.InputJsonValue;
}

async function seedStage3Match(input: {
  id: string;
  source: 'LIVE' | 'BACKFILL';
  status: 'FINISHED' | 'FORFEITED';
  p1: string;
  p2: string;
  winner: string;
  startedAt: Date | null;
  finishedAt: Date;
  withLiveData: boolean;
}): Promise<void> {
  await prisma.game.create({
    data: {
      id: input.id,
      roomCode: `RC-${input.id}`,
      player1Id: input.p1,
      player2Id: input.p2,
      winnerId: input.winner,
      status: input.status,
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
    },
  });

  const durationSec = input.startedAt
    ? Math.floor((input.finishedAt.getTime() - input.startedAt.getTime()) / 1000)
    : null;

  const makeParticipant = (
    userId: string,
    side: 'PLAYER1' | 'PLAYER2',
  ): Prisma.MatchParticipantUncheckedCreateWithoutMatchInput => {
    const won = userId === input.winner;
    const counts = side === 'PLAYER1' ? [1, 2, 3, 4] : [0, 1, 0, 2];
    const delta = won ? 16 : -16;

    if (!input.withLiveData) {
      return {
        userId,
        side,
        result: won ? 'WIN' : 'LOSS',
        shots: null,
        hits: null,
        misses: null,
        ratingEligible: false,
        ratingBefore: null,
        ratingAfter: null,
        ratingDelta: null,
        finishedAt: input.finishedAt,
        hasShots: false,
        hasShipStats: false,
        hasBoards: false,
        hasRating: false,
      };
    }

    const shots = side === 'PLAYER1' ? 20 : 12;
    const hits = side === 'PLAYER1' ? 10 : 4;

    return {
      userId,
      side,
      result: won ? 'WIN' : 'LOSS',
      shots,
      hits,
      misses: shots - hits,
      ratingEligible: true,
      ratingBefore: 1000,
      ratingAfter: 1000 + delta,
      ratingDelta: delta,
      finishedAt: input.finishedAt,
      hasShots: true,
      hasShipStats: true,
      hasBoards: true,
      hasRating: true,
      shipStats: {
        create: counts.map((count, index) => ({ shipSize: index + 1, count })),
      },
      snapshot: {
        create: {
          fieldOwnerSide: side,
          schemaVersion: 1,
          board: makeRichBoardJson(),
        },
      },
    };
  };

  await prisma.match.create({
    data: {
      id: input.id,
      gameId: input.id,
      mode: 'ONLINE',
      status: input.status,
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
      durationSec,
      dataVersion: 1,
      source: input.source,
      participants: {
        create: [makeParticipant(input.p1, 'PLAYER1'), makeParticipant(input.p2, 'PLAYER2')],
      },
    },
  });
}

async function seedStage3CoreDataset() {
  const u1 = 's3-aaa-alice';
  const u2 = 's3-bbb-bob';
  const u3 = 's3-ccc-carol';
  const u4 = 's3-ddd-unranked';

  await prisma.user.createMany({
    data: [
      {
        id: u1,
        email: 's3-alice@example.com',
        passwordHash: 'hash',
        displayName: 'Alice',
        emailVerifiedAt: new Date(),
        wins: 2,
        losses: 2,
      },
      {
        id: u2,
        email: 's3-bob@example.com',
        passwordHash: 'hash',
        displayName: 'Bob',
        emailVerifiedAt: new Date(),
        wins: 3,
        losses: 1,
      },
      {
        id: u3,
        email: 's3-carol@example.com',
        passwordHash: 'hash',
        displayName: 'Carol',
        emailVerifiedAt: new Date(),
        wins: 1,
        losses: 0,
      },
      {
        id: u4,
        email: 's3-unranked@example.com',
        passwordHash: 'hash',
        displayName: 'NoRating',
        emailVerifiedAt: new Date(),
        wins: 5,
        losses: 3,
      },
    ],
  });

  await seedStage3Match({
    id: 's3-match-1',
    source: 'BACKFILL',
    status: 'FINISHED',
    p1: u1,
    p2: u2,
    winner: u2,
    startedAt: new Date('2026-11-05T09:55:00.000Z'),
    finishedAt: new Date('2026-11-05T10:00:00.000Z'),
    withLiveData: false,
  });
  await seedStage3Match({
    id: 's3-match-2-a',
    source: 'BACKFILL',
    status: 'FORFEITED',
    p1: u1,
    p2: u3,
    winner: u3,
    startedAt: null,
    finishedAt: new Date('2026-11-06T10:00:00.000Z'),
    withLiveData: false,
  });
  await seedStage3Match({
    id: 's3-match-2-b',
    source: 'BACKFILL',
    status: 'FINISHED',
    p1: u1,
    p2: u2,
    winner: u1,
    startedAt: new Date('2026-11-06T09:50:00.000Z'),
    finishedAt: new Date('2026-11-06T10:00:00.000Z'),
    withLiveData: false,
  });
  await seedStage3Match({
    id: 's3-match-4-live',
    source: 'LIVE',
    status: 'FINISHED',
    p1: u1,
    p2: u2,
    winner: u1,
    startedAt: new Date('2026-11-10T11:55:00.000Z'),
    finishedAt: new Date('2026-11-10T12:00:00.000Z'),
    withLiveData: true,
  });

  await prisma.ratingState.createMany({
    data: [
      { userId: u3, rating: 1080 },
      { userId: u1, rating: 1050 },
      { userId: u2, rating: 1050 },
    ],
  });

  return { u1, u2, u3, u4 };
}

function planContainsSeqScan(node: unknown, table: string): boolean {
  if (!node || typeof node !== 'object') {
    return false;
  }

  const record = node as Record<string, unknown>;

  if (record['Node Type'] === 'Seq Scan' && record['Relation Name'] === table) {
    return true;
  }

  return Object.values(record).some((value) =>
    Array.isArray(value) ? value.some((item) => planContainsSeqScan(item, table)) : planContainsSeqScan(value, table),
  );
}

async function captureRejection(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => {
      throw new Error('Expected rejection');
    },
    (error: unknown) => error as Error,
  );
}

function parsePrismaEventParams(raw: string): unknown[] {
  const value: unknown = JSON.parse(raw);
  return Array.isArray(value) ? value : [];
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

describe('prisma', { timeout: 30_000 }, () => {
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

    const dryRun = await runBackfillDryRun(createGameDryRunSource(), { batchSize: 2, now: fixedNow });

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

  it('handles an empty database end-to-end for dry-run, backfill, and reconciliation', async () => {
    const fixedNow = new Date('2026-12-29T12:00:00.000Z');
    const dryRun = await runBackfillDryRun(createGameDryRunSource(), { batchSize: 100, now: fixedNow });

    expect(dryRun).toMatchObject({
      readOnly: true,
      batchSize: 100,
      batchesProcessed: 0,
      totals: { games: 0 },
      classification: { eligible: 0, skipUnfinished: 0, skipIncomplete: 0, conflict: 0 },
      examples: [],
    });

    const store = createPrismaBackfillStore(prisma);
    const report = await runBackfill(store, { batchSize: 100, now: () => fixedNow });

    expect(report).toMatchObject({
      status: 'COMPLETED',
      stopped: false,
      totals: { batches: 0, games: 0, processed: 0, skipped: 0, conflicts: 0 },
    });
    expect(await prisma.backfillCheckpoint.findUniqueOrThrow({ where: { jobName: 'matches-backfill' } })).toMatchObject(
      {
        status: 'COMPLETED',
        cursor: null,
        processed: 0,
        skipped: 0,
        conflicts: 0,
        lastError: null,
      },
    );
    expect(await prisma.match.count()).toBe(0);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 100,
      now: fixedNow,
    });

    expect(reconciliation.ok).toBe(true);
    expect(reconciliation.games).toEqual({ total: 0, eligible: 0, eligibleWithoutMatch: 0 });
  });

  it('processes a large mixed history in batches with concurrent finish and surrender completions', async () => {
    const fixedNow = new Date('2026-12-29T12:00:00.000Z');
    const baseDate = new Date('2026-11-01T00:00:00.000Z');
    const totalGames = 1000;
    const totalUsers = 40;

    await prisma.user.createMany({
      data: Array.from({ length: totalUsers }, (_, index) => ({
        email: `it-large-user-${index}@example.com`,
        passwordHash: 'hash',
        displayName: `it-large-user-${index}`,
        emailVerifiedAt: fixedNow,
      })),
    });

    const users = await prisma.user.findMany({
      where: { email: { startsWith: 'it-large-user-' } },
      orderBy: { email: 'asc' },
    });
    const winsByUser = new Map<string, number>();
    const lossesByUser = new Map<string, number>();
    const gameRows: Prisma.GameCreateManyInput[] = [];

    for (let index = 0; index < totalGames; index += 1) {
      const mod = index % 20;
      const p1 = users[index % totalUsers];
      const p2 = users[(index + 1) % totalUsers];
      const p3 = users[(index + 2) % totalUsers];
      const id = `large-${String(index).padStart(6, '0')}`;
      const startedAt = new Date(baseDate.getTime() + index * 1_000);
      const finishedAt = new Date(startedAt.getTime() + 300_000);
      const winnerId = index % 3 === 0 ? p2.id : p1.id;
      let row: Prisma.GameCreateManyInput;

      if (mod < 11) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId,
          startedAt: index % 10 === 0 ? null : startedAt,
          finishedAt,
        };
      } else if (mod < 14) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FORFEITED',
          winnerId,
          startedAt,
          finishedAt,
        };
      } else if (mod === 14) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: null,
          status: 'PENDING',
          winnerId: null,
          startedAt: null,
          finishedAt: null,
        };
      } else if (mod === 15) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'IN_PROGRESS',
          winnerId: null,
          startedAt,
          finishedAt: null,
        };
      } else if (mod === 16) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId: null,
          startedAt,
          finishedAt,
        };
      } else if (mod === 17) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: null,
          status: 'FORFEITED',
          winnerId: null,
          startedAt,
          finishedAt,
        };
      } else if (mod === 18) {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId: p3.id,
          startedAt,
          finishedAt,
        };
      } else {
        row = {
          id,
          roomCode: `RC-${id}`,
          player1Id: p1.id,
          player2Id: p2.id,
          status: 'FINISHED',
          winnerId,
          startedAt,
          finishedAt: new Date(startedAt.getTime() - 60_000),
        };
      }

      gameRows.push(row);

      if (mod < 14) {
        const loserId = winnerId === p1.id ? p2.id : p1.id;
        winsByUser.set(winnerId, (winsByUser.get(winnerId) ?? 0) + 1);
        lossesByUser.set(loserId, (lossesByUser.get(loserId) ?? 0) + 1);
      }
    }

    for (let offset = 0; offset < gameRows.length; offset += 500) {
      await prisma.game.createMany({ data: gameRows.slice(offset, offset + 500) });
    }

    await prisma.$transaction(
      users.map((user) =>
        prisma.user.update({
          where: { id: user.id },
          data: {
            wins: winsByUser.get(user.id) ?? 0,
            losses: lossesByUser.get(user.id) ?? 0,
          },
        }),
      ),
    );

    const dryRun = await runBackfillDryRun(createGameDryRunSource(), { batchSize: 250, now: fixedNow });

    expect(dryRun.totals.byStatus).toEqual({
      PENDING: 50,
      IN_PROGRESS: 50,
      FINISHED: 700,
      FORFEITED: 200,
    });
    expect(dryRun.classification).toEqual({
      eligible: 700,
      skipUnfinished: 100,
      skipIncomplete: 100,
      conflict: 100,
    });

    const store = createPrismaBackfillStore(prisma);
    const canary = await runBackfill(store, { batchSize: 50, maxBatches: 1, now: () => fixedNow });

    expect(canary.status).toBe('IDLE');
    expect(canary.stopped).toBe(true);

    const livePairs = Array.from({ length: 20 }, (_, index) => ({
      id: index < 10 ? `000-live-${index}` : `zzz-live-${index}`,
      player1Id: users[index % totalUsers].id,
      player2Id: users[(index + 1) % totalUsers].id,
      action: index < 10 ? 'finish' : 'surrender',
    }));

    await prisma.game.createMany({
      data: livePairs.map((pair, index) => ({
        id: pair.id,
        roomCode: `RC-${pair.id}`,
        player1Id: pair.player1Id,
        player2Id: pair.player2Id,
        status: 'IN_PROGRESS',
        startedAt: new Date(Date.now() - (index + 2) * 60_000),
        expiresAt: new Date(Date.now() + 600_000),
      })),
    });

    const countersBeforeRows = await prisma.user.findMany({ select: { wins: true, losses: true } });
    const winsBefore = countersBeforeRows.reduce((sum, row) => sum + row.wins, 0);
    const lossesBefore = countersBeforeRows.reduce((sum, row) => sum + row.losses, 0);
    const backfillPromise = runBackfill(store, { batchSize: 500, now: () => fixedNow });
    const liveOperations = livePairs.map((pair) =>
      pair.action === 'finish'
        ? finishGame(pair.id, pair.player1Id, makeLiveMatchData())
        : surrenderGame(pair.id, pair.player1Id, makeLiveMatchData()),
    );
    const [backfillReport, finishedGames] = await Promise.all([backfillPromise, Promise.all(liveOperations)]);

    expect(backfillReport.status).toBe('COMPLETED');
    expect(finishedGames).toHaveLength(20);

    for (let index = 0; index < livePairs.length; index += 1) {
      const pair = livePairs[index];
      const saved = finishedGames[index];
      const expectedWinner = pair.action === 'finish' ? pair.player1Id : pair.player2Id;

      expect(saved.status).toBe(pair.action === 'finish' ? 'FINISHED' : 'FORFEITED');
      expect(saved.winnerId).toBe(expectedWinner);
    }

    expect(await prisma.match.count()).toBe(720);
    expect(await prisma.match.count({ where: { source: 'BACKFILL' } })).toBe(700);
    expect(await prisma.match.count({ where: { source: 'LIVE' } })).toBe(20);
    expect(
      await prisma.match.count({ where: { gameId: { in: livePairs.map((pair) => pair.id) }, source: 'LIVE' } }),
    ).toBe(20);
    expect(
      await prisma.matchParticipant.count({
        where: { match: { source: 'BACKFILL' }, hasShots: false, shots: null },
      }),
    ).toBe(1400);

    const countersAfterRows = await prisma.user.findMany({ select: { wins: true, losses: true } });
    const winsAfter = countersAfterRows.reduce((sum, row) => sum + row.wins, 0);
    const lossesAfter = countersAfterRows.reduce((sum, row) => sum + row.losses, 0);
    expect(winsAfter).toBe(winsBefore + 20);
    expect(lossesAfter).toBe(lossesBefore + 20);

    const ratingChanges = await prisma.ratingChange.findMany();
    expect(ratingChanges).toHaveLength(40);
    expect(ratingChanges.reduce((sum, change) => sum + change.delta, 0)).toBe(0);

    const reconciliation = await runBackfillReconciliation(createPrismaReconciliationSource(prisma), {
      batchSize: 500,
      now: fixedNow,
    });

    expect(reconciliation.ok, JSON.stringify(reconciliation.invariants)).toBe(true);
    expect(reconciliation.games).toEqual({ total: 1020, eligible: 720, eligibleWithoutMatch: 0 });
    expect(reconciliation.matches).toMatchObject({ total: 720, live: 20, backfill: 700 });
    expect(reconciliation.usersCounters).toMatchObject({
      winsDelta: 0,
      lossesDelta: 0,
      usersWithWinsMismatch: 0,
      usersWithLossesMismatch: 0,
    });

    const repeated = await runBackfill(store, {
      batchSize: 500,
      restart: true,
      now: () => fixedNow,
    });

    expect(repeated.status).toBe('COMPLETED');
    expect(repeated.totals.processed).toBe(0);
    expect(repeated.totals.reasons.existing_backfill_match).toBe(700);
    expect(await prisma.match.count()).toBe(720);
  });

  it('serves history, detail, rating and extended stats with real SQL filters and privacy', async () => {
    const { u1, u2, u3, u4 } = await seedStage3CoreDataset();

    const history = await getMatchHistory(u1, { page: 1, limit: 10 });
    expect(history.items.map((item) => item.id)).toEqual([
      's3-match-4-live',
      's3-match-2-b',
      's3-match-2-a',
      's3-match-1',
    ]);
    expect(history.pagination).toEqual({ page: 1, limit: 10, total: 4, totalPages: 1 });

    const losses = await getMatchHistory(u1, { page: 1, limit: 10, result: 'loss' });
    expect(losses.items.map((item) => item.id)).toEqual(['s3-match-2-a', 's3-match-1']);

    const vsBob = await getMatchHistory(u1, { page: 1, limit: 10, opponent: 'bOb' });
    expect(vsBob.items.map((item) => item.id)).toEqual(['s3-match-4-live', 's3-match-2-b', 's3-match-1']);

    const halfOpen = await getMatchHistory(u1, {
      page: 1,
      limit: 10,
      from: '2026-11-06T10:00:00.000Z',
      to: '2026-11-10T12:00:00.000Z',
    });
    expect(halfOpen.items.map((item) => item.id)).toEqual(['s3-match-2-b', 's3-match-2-a']);

    const page2 = await getMatchHistory(u1, { page: 2, limit: 2 });
    expect(page2.items.map((item) => item.id)).toEqual(['s3-match-2-a', 's3-match-1']);
    expect(page2.pagination).toEqual({ page: 2, limit: 2, total: 4, totalPages: 2 });

    const liveDetail = await getMatchDetail(u1, 's3-match-4-live');
    expect(liveDetail.you.userId).toBe(u1);
    expect(liveDetail.opponent.userId).toBe(u2);
    expect(liveDetail.you.shipStats).toEqual({ '1': 1, '2': 2, '3': 3, '4': 4 });
    expect(liveDetail.boards.own?.cells).toHaveLength(100);
    expect(liveDetail.boards.own?.ships).toHaveLength(2);
    expect(liveDetail.boards.opponent?.cells).toHaveLength(4);
    expect(liveDetail.boards.opponent?.cells.every((cell) => cell.state !== 'empty')).toBe(true);
    expect(liveDetail.boards.opponent?.ships).toHaveLength(1);
    expect(liveDetail.boards.opponent?.ships[0]?.id).toBe(1);

    const nonParticipantError = await captureRejection(getMatchDetail(u4, 's3-match-4-live'));
    const missingError = await captureRejection(getMatchDetail(u4, 's3-no-such-match'));
    expect(nonParticipantError).toMatchObject({ statusCode: 404, code: 'NOT_FOUND', message: missingError.message });
    expect(missingError).toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });

    const legacyDetail = await getMatchDetail(u1, 's3-match-1');
    expect(legacyDetail.boards).toEqual({ own: null, opponent: null });
    expect(legacyDetail.you.shipStats).toBeNull();
    expect(legacyDetail.shots).toBeNull();

    const rating = await getRatingLeaderboard(u2, 1, 2);
    expect(rating.items.map((row) => [row.rank, row.userId])).toEqual([
      [1, u3],
      [2, u1],
    ]);
    expect(rating.me).toMatchObject({ ranked: true, rank: 3, rating: 1050, wins: 3, losses: 1, matchesPlayed: 4 });
    expect(rating.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });

    const unranked = await getRatingLeaderboard(u4, 1, 20);
    expect(unranked.me).toEqual({
      ranked: false,
      rank: null,
      rating: null,
      wins: 5,
      losses: 3,
      matchesPlayed: 8,
    });

    const stats = await getExtendedStats(u1);
    expect(stats).toMatchObject({
      matches: 4,
      wins: 2,
      losses: 2,
      winRate: 0.5,
      avgAccuracy: 0.5,
      currentStreak: { result: 'win', length: 2 },
      bestStreak: { result: 'loss', length: 2 },
      matchesByDay: [
        { date: '2026-11-05', count: 1 },
        { date: '2026-11-06', count: 2 },
        { date: '2026-11-10', count: 1 },
      ],
      shipsSunk: { '1': 1, '2': 2, '3': 3, '4': 4 },
      previousPeriod: null,
    });

    const legacyOnlyStats = await getExtendedStats(u3);
    expect(legacyOnlyStats.matches).toBe(1);
    expect(legacyOnlyStats.avgAccuracy).toBeNull();
    expect(legacyOnlyStats.shipsSunk).toBeNull();
  });

  it('treats opponent filter as exact literal match escaping %, _ and backslash', async () => {
    const u1 = 's3-spec-me';
    const opponents = [
      { id: 's3-spec-pct', displayName: 'Pro%', matchId: 's3-spec-m-pct' },
      { id: 's3-spec-under', displayName: 'A_B', matchId: 's3-spec-m-under' },
      { id: 's3-spec-backslash', displayName: 'C:\\Temp\\', matchId: 's3-spec-m-backslash' },
      { id: 's3-spec-plain', displayName: 'Bob', matchId: 's3-spec-m-plain' },
    ];

    await prisma.user.createMany({
      data: [u1, ...opponents.map((item) => item.id)].map((id, index) => ({
        id,
        email: `s3-spec-${index}@example.com`,
        passwordHash: 'hash',
        displayName: index === 0 ? 'SpecMe' : opponents[index - 1]!.displayName,
        emailVerifiedAt: new Date('2026-11-01T00:00:00.000Z'),
      })),
    });

    for (const [index, opponent] of opponents.entries()) {
      await seedStage3Match({
        id: opponent.matchId,
        source: 'BACKFILL',
        status: 'FINISHED',
        p1: u1,
        p2: opponent.id,
        winner: u1,
        startedAt: new Date('2026-11-05T09:55:00.000Z'),
        finishedAt: new Date(Date.UTC(2026, 10, 5, 10, index)),
        withLiveData: false,
      });
    }

    const cases: Array<[string, string[]]> = [
      ['pro%', ['s3-spec-m-pct']],
      ['Pro%', ['s3-spec-m-pct']],
      ['%', []],
      ['_', []],
      ['100%', []],
      ['a_b', ['s3-spec-m-under']],
      ['a%b', []],
      ['c:\\temp\\', ['s3-spec-m-backslash']],
      ['C:\\TEMP\\', ['s3-spec-m-backslash']],
      ['bob', ['s3-spec-m-plain']],
    ];

    for (const [opponentFilter, expectedIds] of cases) {
      const page = await getMatchHistory(u1, { page: 1, limit: 20, opponent: opponentFilter });
      expect(page.items.map((item) => item.id)).toEqual(expectedIds);
      expect(page.pagination.total).toBe(expectedIds.length);
    }
  });

  it('executes constant SQL queries without N+1 and uses indexes without sort on larger volume', async () => {
    const { u1, u2 } = await seedStage3CoreDataset();

    const bulkGames: Prisma.GameCreateManyInput[] = [];
    const bulkMatches: Prisma.MatchCreateManyInput[] = [];
    const bulkParticipants: Prisma.MatchParticipantCreateManyInput[] = [];
    const baseMs = Date.parse('2026-10-01T00:00:00.000Z');
    const extraGames = 3000;

    for (let index = 0; index < extraGames; index += 1) {
      const id = `bulk-${String(index).padStart(6, '0')}`;
      const finishedAt = new Date(baseMs + index * 60_000);
      const startedAt = new Date(finishedAt.getTime() - 300_000);
      const winnerId = index % 2 === 0 ? u1 : u2;

      bulkGames.push({
        id,
        roomCode: `RC-${id}`,
        player1Id: u1,
        player2Id: u2,
        status: 'FINISHED',
        winnerId,
        startedAt,
        finishedAt,
      });
      bulkMatches.push({
        id,
        gameId: id,
        mode: 'ONLINE',
        status: 'FINISHED',
        source: 'BACKFILL',
        startedAt,
        finishedAt,
        durationSec: 300,
        dataVersion: 1,
      });
      bulkParticipants.push(
        {
          matchId: id,
          userId: u1,
          side: 'PLAYER1',
          result: winnerId === u1 ? 'WIN' : 'LOSS',
          finishedAt,
          ratingEligible: false,
          hasShots: false,
          hasShipStats: false,
          hasBoards: false,
          hasRating: false,
        },
        {
          matchId: id,
          userId: u2,
          side: 'PLAYER2',
          result: winnerId === u2 ? 'WIN' : 'LOSS',
          finishedAt,
          ratingEligible: false,
          hasShots: false,
          hasShipStats: false,
          hasBoards: false,
          hasRating: false,
        },
      );
    }

    for (let offset = 0; offset < extraGames; offset += 1500) {
      await prisma.game.createMany({ data: bulkGames.slice(offset, offset + 1500) });
      await prisma.match.createMany({ data: bulkMatches.slice(offset, offset + 1500) });
    }

    for (let offset = 0; offset < bulkParticipants.length; offset += 1500) {
      await prisma.matchParticipant.createMany({ data: bulkParticipants.slice(offset, offset + 1500) });
    }

    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required for query count and EXPLAIN tests');
    }

    const adapter = new PrismaPg({ connectionString: databaseUrl });
    const measureClient = new PrismaClient({
      adapter,
      log: [{ emit: 'event', level: 'query' }],
    });
    let events: Array<{ query: string; params: string }> = [];
    const clientWithEvents = measureClient as unknown as {
      $on: (event: 'query', cb: (event: { query: string; params: string }) => void) => void;
    };
    clientWithEvents.$on('query', (event) => {
      if (event.query.trim().toUpperCase().startsWith('SELECT')) {
        events.push({ query: event.query, params: event.params });
      }
    });

    const pgPool = new Pool({ connectionString: databaseUrl, max: 1 });

    const runWithCapturedQueries = async <T>(fn: (c: PrismaClient) => Promise<T>) => {
      events = [];
      const result = await fn(measureClient as unknown as PrismaClient);
      return { result, queries: [...events] };
    };

    try {
      const smallPage = await runWithCapturedQueries((c) => getMatchHistory(u1, { page: 1, limit: 5 }, c));
      const largePage = await runWithCapturedQueries((c) => getMatchHistory(u1, { page: 1, limit: 100 }, c));

      expect(smallPage.result.items).toHaveLength(5);
      expect(largePage.result.items).toHaveLength(100);
      expect(largePage.queries.length).toBe(smallPage.queries.length);
      expect(largePage.queries.length).toBeLessThanOrEqual(8);

      const detailA = await runWithCapturedQueries((c) => getMatchDetail(u1, 's3-match-4-live', c));
      const detailB = await runWithCapturedQueries((c) => getMatchDetail(u1, 'bulk-000010', c));
      expect(detailA.queries.length).toBe(detailB.queries.length);
      expect(detailA.queries.length).toBeLessThanOrEqual(8);

      const ratingSmall = await runWithCapturedQueries((c) => getRatingLeaderboard(u1, 1, 1, c));
      const ratingLarge = await runWithCapturedQueries((c) => getRatingLeaderboard(u1, 1, 3, c));
      expect(ratingSmall.result.items).toHaveLength(1);
      expect(ratingLarge.result.items).toHaveLength(3);
      expect(ratingLarge.queries.length).toBe(ratingSmall.queries.length);
      expect(ratingLarge.queries.length).toBeLessThanOrEqual(6);

      const statsRun = await runWithCapturedQueries((c) => getExtendedStats(u1, c));
      expect(statsRun.result.matches).toBe(3004);
      expect(statsRun.queries.length).toBeLessThanOrEqual(6);

      const historyPageQuery = largePage.queries.find(
        (q) =>
          q.query.toLowerCase().includes('match_participants') &&
          q.query.toLowerCase().includes('order by') &&
          q.query.toLowerCase().includes('limit'),
      );
      const ratingPageQuery = ratingLarge.queries.find(
        (q) =>
          q.query.toLowerCase().includes('rating_states') &&
          q.query.toLowerCase().includes('order by') &&
          q.query.toLowerCase().includes('limit'),
      );

      expect(historyPageQuery, 'history pagination SQL captured').toBeDefined();
      expect(ratingPageQuery, 'rating pagination SQL captured').toBeDefined();

      const explainClient = await pgPool.connect();
      try {
        await explainClient.query('BEGIN READ ONLY');
        await explainClient.query('SET LOCAL enable_seqscan = off');
        await explainClient.query('SET LOCAL enable_bitmapscan = off');

        const historyExplain = await explainClient.query(
          `EXPLAIN (ANALYZE, FORMAT JSON) ${historyPageQuery!.query}`,
          parsePrismaEventParams(historyPageQuery!.params),
        );
        const historyPlan = historyExplain.rows[0]['QUERY PLAN'];
        expect(planContainsSeqScan(historyPlan, 'match_participants')).toBe(false);
        expect(JSON.stringify(historyPlan)).toContain('match_participants_user_id_finished_at_match_id_idx');

        const ratingExplain = await explainClient.query(
          `EXPLAIN (ANALYZE, FORMAT JSON) ${ratingPageQuery!.query}`,
          parsePrismaEventParams(ratingPageQuery!.params),
        );
        const ratingPlan = ratingExplain.rows[0]['QUERY PLAN'];
        expect(planContainsSeqScan(ratingPlan, 'rating_states')).toBe(false);
        expect(JSON.stringify(ratingPlan)).toContain('rating_states_leaderboard_order_idx');
        expect(JSON.stringify(ratingPlan)).not.toContain('"Node Type":"Sort"');

        const indexRows = await explainClient.query(
          `SELECT indexname FROM pg_indexes WHERE tablename = 'rating_states'`,
        );
        expect(indexRows.rows.map((row) => row.indexname)).toContain('rating_states_leaderboard_order_idx');

        await explainClient.query('ROLLBACK');
      } catch (error) {
        await explainClient.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        explainClient.release();
      }
    } finally {
      await pgPool.end();
      await measureClient.$disconnect();
    }
  }, 60_000);
});
