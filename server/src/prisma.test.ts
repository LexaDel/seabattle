import { PrismaPg } from '@prisma/adapter-pg';
import {
  battleInviteEventPayloadSchema,
  type BattleInviteView,
  ERROR_CODES,
  FRIENDS_EVENTS,
  friendRequestEventPayloadSchema,
  type FriendRequestEventPayload,
  friendsFriendRemovedPayloadSchema,
  INVITE_EVENTS,
  type RoomView,
  ROOM_EVENTS,
  type SocketAck,
} from '@seabattle/game-protocol';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { io as ClientIo, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackfillStore, BackfillTransaction, LegacyGameBatchSource } from './services/backfill/index.js';
import type { LiveMatchData } from './services/game/liveMatch.js';

import { env } from './config/env.js';
import { PrismaClient, type Prisma } from './generated/prisma/client.js';
import { prisma } from './prisma.js';
import { createServerInstance } from './server.js';
import { getExtendedStats } from './services/analytics/extendedStats/getExtendedStats.js';
import { getMatchDetail, getMatchHistory } from './services/analytics/history/index.js';
import {
  createPrismaBackfillStore,
  createPrismaReconciliationSource,
  runBackfill,
  runBackfillDryRun,
  runBackfillReconciliation,
} from './services/backfill/index.js';
import {
  acceptFriendRequest,
  declineFriendRequest,
  getFriendsOverview,
  removeFriend,
  sendFriendRequest,
  setPresenceMode,
} from './services/friends/index.js';
import { finishGame, surrenderGame } from './services/game/game.service.js';
import { InviteService } from './services/invites/index.js';
import { PresenceService } from './services/presence/index.js';
import { getRatingLeaderboard } from './services/rating/getRatingLeaderboard.js';

function signSocketToken(userId: string): string {
  return jwt.sign({ userId }, env.JWT_ACCESS_SECRET, { expiresIn: '5m' });
}

async function openAuthedSocket(port: number, userId: string): Promise<ClientSocket> {
  const client = ClientIo(`http://127.0.0.1:${port}`, {
    auth: { token: signSocketToken(userId) },
    autoConnect: false,
    reconnection: false,
  });

  await new Promise<void>((resolve, reject) => {
    client.once('connect', () => resolve());
    client.once('connect_error', (error) => reject(error));
    client.connect();
  });

  return client;
}

function emitSocketAck<T>(socket: ClientSocket, event: string, payload?: unknown): Promise<SocketAck<T>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting socket ack for ${event}`)), 10_000);
    socket.emit(event, payload ?? {}, (response: SocketAck<T>) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function unwrapSocketOk<T>(response: SocketAck<T>): T {
  if (!response.success) {
    throw new Error(`Expected socket success, got error: ${response.code ?? ''} ${response.message}`);
  }
  return response.data;
}

function expectSocketError(response: SocketAck<unknown>, code: string) {
  expect(response.success).toBe(false);
  if (response.success) {
    throw new Error(`Expected socket error ${code}`);
  }
  expect(response.code).toBe(code);
  return { code: response.code, message: response.message };
}

const sleepMs = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readInviteStatus(inviteId: string) {
  const row = await prisma.battleInvite.findUnique({
    where: { id: inviteId },
    select: { status: true, version: true, respondedAt: true },
  });
  return row;
}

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
      prisma.battleInvite.deleteMany(),
      prisma.friendRequest.deleteMany(),
      prisma.friendship.deleteMany(),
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

  it('enforces friend SQL constraints, partial unique index and cascade on user delete', async () => {
    const u1 = await createUser('fr-sql-1');
    const u2 = await createUser('fr-sql-2');
    const u3 = await createUser('fr-sql-3');
    const low = u1.id < u2.id ? u1.id : u2.id;
    const high = u1.id < u2.id ? u2.id : u1.id;

    const selfRequestError = await captureRejection(
      prisma.friendRequest.create({ data: { senderId: u1.id, receiverId: u1.id } }),
    );
    expect(selfRequestError).toBeInstanceOf(Error);

    await prisma.friendRequest.create({ data: { senderId: u1.id, receiverId: u2.id, status: 'PENDING' } });

    for (const pair of [
      { senderId: u2.id, receiverId: u1.id },
      { senderId: u1.id, receiverId: u2.id },
    ]) {
      const duplicatePending = await captureRejection(
        prisma.friendRequest.create({ data: { ...pair, status: 'PENDING' } }),
      );
      expect(duplicatePending).toMatchObject({ code: 'P2002' });
    }

    await prisma.friendRequest.updateMany({
      where: { senderId: u1.id, receiverId: u2.id, status: 'PENDING' },
      data: { status: 'DECLINED', respondedAt: new Date() },
    });
    // Partial unique applies only to PENDING: after decline a new PENDING can be inserted.
    await prisma.friendRequest.create({ data: { senderId: u1.id, receiverId: u2.id, status: 'PENDING' } });
    expect(await prisma.friendRequest.count({ where: { senderId: u1.id, receiverId: u2.id } })).toBe(2);

    const wrongOrderError = await captureRejection(
      prisma.friendship.create({ data: { userLowId: high, userHighId: low } }),
    );
    expect(wrongOrderError).toBeInstanceOf(Error);

    await prisma.friendship.create({ data: { userLowId: low, userHighId: high } });
    const duplicateFriendship = await captureRejection(
      prisma.friendship.create({ data: { userLowId: low, userHighId: high } }),
    );
    expect(duplicateFriendship).toMatchObject({ code: 'P2002' });

    await sendFriendRequest(u3.id, u1.displayName);
    const u1u3Pair = u3.id < u1.id ? { userLowId: u3.id, userHighId: u1.id } : { userLowId: u1.id, userHighId: u3.id };
    await prisma.friendship.create({ data: u1u3Pair });

    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes WHERE tablename IN ('friend_requests', 'friendships')
    `;
    const indexNames = indexes.map((row) => row.indexname);
    for (const expected of [
      'friend_requests_one_pending_pair_idx',
      'friend_requests_receiver_id_status_idx',
      'friend_requests_sender_id_status_idx',
      'friendships_user_low_id_user_high_id_key',
      'friendships_user_high_id_user_low_id_idx',
    ]) {
      expect(indexNames).toContain(expected);
    }

    // Cascade: deleting u3 removes u3 friendships and requests, leaving u1/u2 records intact.
    await prisma.user.delete({ where: { id: u3.id } });
    expect(await prisma.friendship.count({ where: u1u3Pair })).toBe(0);
    expect(await prisma.friendRequest.count({ where: { senderId: u3.id } })).toBe(0);
    expect(await prisma.friendship.count({ where: { userLowId: low, userHighId: high } })).toBe(1);
    expect(await prisma.friendRequest.count({ where: { senderId: u1.id, receiverId: u2.id } })).toBe(2);
  });

  it('runs friendship lifecycle, idempotent replays and privacy without touching match history', async () => {
    const uA = await createUser('fr-life-a');
    const uB = await createUser('fr-life-b');
    const uC = await createUser('fr-life-c');

    expect(await getFriendsOverview(uA.id)).toEqual({ friends: [], incoming: [], outgoing: [] });

    const sent = await sendFriendRequest(uA.id, uB.displayName.toUpperCase());
    expect(sent.created).toBe(true);
    expect(sent.request.status).toBe('PENDING');
    expect(sent.request.sender.userId).toBe(uA.id);
    expect(sent.request.receiver.userId).toBe(uB.id);
    expect(sent.request.respondedAt).toBeNull();

    const replaySend = await sendFriendRequest(uA.id, uB.displayName);
    expect(replaySend.created).toBe(false);
    expect(replaySend.request.id).toBe(sent.request.id);
    expect(await prisma.friendRequest.count()).toBe(1);

    const aOut = await getFriendsOverview(uA.id);
    const bIn = await getFriendsOverview(uB.id);
    expect(aOut.outgoing).toHaveLength(1);
    expect(aOut.incoming).toHaveLength(0);
    expect(bIn.incoming).toHaveLength(1);
    expect(bIn.incoming[0]?.sender).toEqual({ userId: uA.id, displayName: uA.displayName });

    await expect(acceptFriendRequest(uC.id, sent.request.id)).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
    await expect(acceptFriendRequest(uA.id, sent.request.id)).rejects.toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
    await expect(declineFriendRequest(uA.id, sent.request.id)).rejects.toMatchObject({ statusCode: 404 });

    const accepted = await acceptFriendRequest(uB.id, sent.request.id);
    expect(accepted.friendship.userId).toBe(uA.id);
    expect(accepted.friendship.displayName).toBe(uA.displayName);

    const storedAfterFirstAccept = await prisma.friendRequest.findUniqueOrThrow({ where: { id: sent.request.id } });
    const acceptedAgain = await acceptFriendRequest(uB.id, sent.request.id);
    const storedAfterRepeatAccept = await prisma.friendRequest.findUniqueOrThrow({ where: { id: sent.request.id } });

    expect(acceptedAgain.friendship).toEqual(accepted.friendship);
    expect(storedAfterRepeatAccept.respondedAt?.getTime()).toBe(storedAfterFirstAccept.respondedAt?.getTime());
    expect(await prisma.friendship.count()).toBe(1);

    const aView = await getFriendsOverview(uA.id);
    const bView = await getFriendsOverview(uB.id);
    expect(aView).toEqual({
      friends: [{ userId: uB.id, displayName: uB.displayName, online: false }],
      incoming: [],
      outgoing: [],
    });
    expect(bView.friends).toEqual([{ userId: uA.id, displayName: uA.displayName, online: false }]);
    expect(JSON.stringify(aView)).not.toContain('email');
    expect(JSON.stringify(aView)).not.toContain('presenceMode');
    expect(JSON.stringify(aView)).not.toContain('@example.com');

    await expect(sendFriendRequest(uA.id, uB.displayName)).rejects.toMatchObject({
      statusCode: 409,
      code: 'ALREADY_FRIENDS',
    });

    // Presence online via real PresenceService grace window + persisted INVISIBLE in PostgreSQL.
    const presence = new PresenceService({ gracePeriodMs: 60 });
    try {
      presence.connect(uB.id, 'sock-life-1', 'AUTO');
      const isPresent = (id: string) => presence.isPresent(id);
      const onModeChanged = (_uid: string, mode: 'AUTO' | 'INVISIBLE') => presence.setMode(uB.id, mode);

      const onlineBeforeInvisible = await getFriendsOverview(uA.id, undefined, isPresent);
      expect(onlineBeforeInvisible.friends[0]?.online).toBe(true);

      const modeInvisible = await setPresenceMode(uB.id, 'INVISIBLE', undefined, onModeChanged);
      expect(modeInvisible.mode).toBe('INVISIBLE');
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(false);
      expect(presence.activeSocketCount(uB.id)).toBe(1);

      await setPresenceMode(uB.id, 'AUTO', undefined, onModeChanged);
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(true);

      presence.disconnect(uB.id, 'sock-life-1');
      expect(presence.activeSocketCount(uB.id)).toBe(0);
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(true);

      await new Promise((resolve) => setTimeout(resolve, 90));
      expect((await getFriendsOverview(uA.id, undefined, isPresent)).friends[0]?.online).toBe(false);
    } finally {
      presence.stop();
    }

    // Create a match between friends to prove removeFriend leaves match history intact.
    await seedStage3Match({
      id: 's4-friend-match-1',
      source: 'LIVE',
      status: 'FINISHED',
      p1: uA.id,
      p2: uB.id,
      winner: uA.id,
      startedAt: new Date('2026-12-10T10:00:00.000Z'),
      finishedAt: new Date('2026-12-10T10:05:00.000Z'),
      withLiveData: true,
    });
    const [matchesBefore, gamesBefore, participantsBefore] = await Promise.all([
      prisma.match.count(),
      prisma.game.count(),
      prisma.matchParticipant.count(),
    ]);

    await removeFriend(uA.id, uB.id);
    await removeFriend(uA.id, uB.id); // idempotent repeat
    expect((await getFriendsOverview(uA.id)).friends).toEqual([]);
    expect((await getFriendsOverview(uB.id)).friends).toEqual([]);

    expect(await prisma.match.count()).toBe(matchesBefore);
    expect(await prisma.game.count()).toBe(gamesBefore);
    expect(await prisma.matchParticipant.count()).toBe(participantsBefore);

    // Replaying an old ACCEPTED request after friendship deletion must not resurrect friendship.
    await expect(acceptFriendRequest(uB.id, sent.request.id)).rejects.toMatchObject({
      statusCode: 409,
      code: 'FRIEND_REQUEST_PROCESSED',
    });
    expect(await prisma.friendship.count()).toBe(0);

    // After removeFriend a brand-new request can be sent and declined idempotently.
    const fresh = await sendFriendRequest(uA.id, uB.displayName);
    expect(fresh.created).toBe(true);
    expect(fresh.request.id).not.toBe(sent.request.id);

    const declined = await declineFriendRequest(uB.id, fresh.request.id);
    expect(declined.request.status).toBe('DECLINED');
    const declinedAgain = await declineFriendRequest(uB.id, fresh.request.id);
    expect(declinedAgain.request.respondedAt).toBe(declined.request.respondedAt);

    await expect(acceptFriendRequest(uB.id, fresh.request.id)).rejects.toMatchObject({
      statusCode: 409,
      code: 'FRIEND_REQUEST_PROCESSED',
    });

    // Declined does not block future requests in reverse direction either.
    const reverse = await sendFriendRequest(uB.id, uA.displayName);
    expect(reverse.created).toBe(true);
    expect(reverse.request.status).toBe('PENDING');
  });

  it('handles concurrent cross requests, parallel accepts and accept/decline races without deadlocks', async () => {
    // 12 pairs sending cross requests simultaneously: no errors, exactly 1 friendship, 0 PENDING left.
    for (let pairIndex = 0; pairIndex < 12; pairIndex += 1) {
      const a = await createUser(`fr-cross-${pairIndex}-a`);
      const b = await createUser(`fr-cross-${pairIndex}-b`);

      const results = await Promise.all([
        sendFriendRequest(a.id, b.displayName),
        sendFriendRequest(b.id, a.displayName),
      ]);

      expect(results.some((r) => r.autoAccepted)).toBe(true);
      const pairFilter = {
        OR: [
          { senderId: a.id, receiverId: b.id },
          { senderId: b.id, receiverId: a.id },
        ],
      };
      expect(await prisma.friendRequest.count({ where: { ...pairFilter, status: 'PENDING' } })).toBe(0);
      expect(await prisma.friendRequest.count({ where: { ...pairFilter, status: 'ACCEPTED' } })).toBe(1);

      const pair = a.id < b.id ? { userLowId: a.id, userHighId: b.id } : { userLowId: b.id, userHighId: a.id };
      expect(await prisma.friendship.count({ where: pair })).toBe(1);

      const viewA = await getFriendsOverview(a.id);
      const viewB = await getFriendsOverview(b.id);
      expect(viewA.friends.map((f) => f.userId)).toEqual([b.id]);
      expect(viewB.friends.map((f) => f.userId)).toEqual([a.id]);
    }

    // Parallel accepts of the same request by receiver tabs all succeed and create one friendship.
    const sender = await createUser('fr-race-sender');
    const receiver = await createUser('fr-race-receiver');
    const req = await sendFriendRequest(sender.id, receiver.displayName);
    const parallelAccepted = await Promise.all([
      acceptFriendRequest(receiver.id, req.request.id),
      acceptFriendRequest(receiver.id, req.request.id),
      acceptFriendRequest(receiver.id, req.request.id),
    ]);
    const ids = new Set(parallelAccepted.map((item) => item.friendship.id));
    expect(ids.size).toBe(1);
    expect(await prisma.friendship.count()).toBe(13);
    await removeFriend(sender.id, receiver.id);

    // Simultaneous duplicate submits of the exact same A -> B request return one row id.
    const dupSender = await createUser('fr-dup-sender');
    const dupTarget = await createUser('fr-dup-target');
    const duplicateSends = await Promise.all([
      sendFriendRequest(dupSender.id, dupTarget.displayName),
      sendFriendRequest(dupSender.id, dupTarget.displayName),
      sendFriendRequest(dupSender.id, dupTarget.displayName),
    ]);
    expect(new Set(duplicateSends.map((r) => r.request.id)).size).toBe(1);
    expect(duplicateSends.filter((r) => r.created)).toHaveLength(1);
    expect(await prisma.friendRequest.count({ where: { senderId: dupSender.id, receiverId: dupTarget.id } })).toBe(1);
    expect(await prisma.friendRequest.count({ where: { senderId: dupSender.id, status: 'PENDING' } })).toBe(1);

    // Concurrent accept vs decline on the same request: exactly one wins, no partial state.
    for (let raceIndex = 0; raceIndex < 15; raceIndex += 1) {
      const a = await createUser(`fr-race-${raceIndex}-a`);
      const b = await createUser(`fr-race-${raceIndex}-b`);
      const request = (await sendFriendRequest(a.id, b.displayName)).request;

      const [acceptOutcome, declineOutcome] = await Promise.allSettled([
        acceptFriendRequest(b.id, request.id),
        declineFriendRequest(b.id, request.id),
      ]);

      expect(acceptOutcome.status === 'fulfilled' && declineOutcome.status === 'fulfilled').toBe(false);
      const pair = a.id < b.id ? { userLowId: a.id, userHighId: b.id } : { userLowId: b.id, userHighId: a.id };
      const stored = await prisma.friendRequest.findUniqueOrThrow({ where: { id: request.id } });
      const friendshipCount = await prisma.friendship.count({ where: pair });

      if (acceptOutcome.status === 'fulfilled') {
        expect(acceptOutcome.value.friendship.userId).toBe(a.id);
        expect(stored.status).toBe('ACCEPTED');
        expect(friendshipCount).toBe(1);
        expect(declineOutcome.status).toBe('rejected');
        if (declineOutcome.status === 'rejected') {
          expect(declineOutcome.reason).toMatchObject({ statusCode: 409, code: 'FRIEND_REQUEST_PROCESSED' });
        }

        const replayAfterWin = await acceptFriendRequest(b.id, request.id);
        expect(replayAfterWin.friendship.id).toBe(acceptOutcome.value.friendship.id);
        await removeFriend(a.id, b.id);
      } else {
        expect(declineOutcome.status).toBe('fulfilled');
        expect(stored.status).toBe('DECLINED');
        expect(friendshipCount).toBe(0);
        if (acceptOutcome.status === 'rejected') {
          expect(acceptOutcome.reason).toMatchObject({ statusCode: 409, code: 'FRIEND_REQUEST_PROCESSED' });
        }

        const storedBeforeReplay = stored.respondedAt?.getTime();
        await declineFriendRequest(b.id, request.id);
        const afterReplay = await prisma.friendRequest.findUniqueOrThrow({ where: { id: request.id } });
        expect(afterReplay.respondedAt?.getTime()).toBe(storedBeforeReplay);
      }
    }
  }, 60_000);

  it('executes constant SQL query count for getFriendsOverview without N+1 on larger friend lists', async () => {
    const me = await createUser('fr-nplus-me');
    const makeOthers = async (count: number, prefix: string) =>
      Promise.all(Array.from({ length: count }, (_, i) => createUser(`${prefix}-${String(i).padStart(3, '0')}`)));

    const firstBatch = await makeOthers(5, 'fr-nplus-a');
    for (const other of firstBatch) {
      const sent = await sendFriendRequest(me.id, other.displayName);
      await acceptFriendRequest(other.id, sent.request.id);
    }

    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error('DATABASE_URL is required for query count test');

    const measureClient = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl }),
      log: [{ emit: 'event', level: 'query' }],
    });
    let selectCount = 0;
    const clientWithEvents = measureClient as unknown as {
      $on: (event: 'query', cb: (event: { query: string }) => void) => void;
    };
    clientWithEvents.$on('query', (event) => {
      if (event.query.trim().toUpperCase().startsWith('SELECT')) selectCount += 1;
    });

    try {
      selectCount = 0;
      const small = await getFriendsOverview(me.id, measureClient as unknown as PrismaClient, () => false);
      const smallSelects = selectCount;

      const bigBatch = await makeOthers(50, 'fr-nplus-b');
      for (const other of bigBatch) {
        // Create PENDING incoming and outgoing requests directly to test scaling.
        await prisma.friendRequest.create({
          data: { senderId: other.id, receiverId: me.id, status: 'PENDING' },
        });
      }
      const reverseTargets = await makeOthers(30, 'fr-nplus-c');
      for (const target of reverseTargets) {
        await prisma.friendRequest.create({
          data: { senderId: me.id, receiverId: target.id, status: 'PENDING' },
        });
      }

      selectCount = 0;
      const large = await getFriendsOverview(me.id, measureClient as unknown as PrismaClient, () => false);
      const largeSelects = selectCount;

      expect(small.friends).toHaveLength(5);
      expect(large.friends).toHaveLength(5);
      expect(large.incoming.length).toBeGreaterThanOrEqual(50);
      expect(large.outgoing).toHaveLength(30);
      expect(largeSelects).toBe(smallSelects);
      expect(largeSelects).toBeLessThanOrEqual(6);
    } finally {
      await measureClient.$disconnect();
    }
  });

  it('runs invite flow over real sockets and PostgreSQL: send, privacy, foreign user, decline, accept join flow and replay', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 30_000 });

    const uA = await createUser('inv1-a');
    const uB = await createUser('inv1-b');
    const uC = await createUser('inv1-c');
    const pair = uA.id < uB.id ? { userLowId: uA.id, userHighId: uB.id } : { userLowId: uB.id, userHighId: uA.id };
    await prisma.friendship.create({ data: pair });

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const client = await openAuthedSocket(port, uid);
      clients.push(client);
      return client;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      const clientC = await open(uC.id);

      const newB: unknown[] = [];
      const updatedB: unknown[] = [];
      const updatedA: unknown[] = [];
      const allC: unknown[] = [];
      const roomStateB: RoomView[] = [];

      clientB.on(INVITE_EVENTS.NEW, (p) => newB.push(p));
      clientB.on(INVITE_EVENTS.UPDATED, (p) => updatedB.push(p));
      clientA.on(INVITE_EVENTS.UPDATED, (p) => updatedA.push(p));
      clientC.on(INVITE_EVENTS.NEW, (p) => allC.push(p));
      clientC.on(INVITE_EVENTS.UPDATED, (p) => allC.push(p));
      clientB.on(ROOM_EVENTS.STATE, (v: RoomView) => roomStateB.push(v));

      // Nonexistent room -> NOT_FOUND.
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: 'ABCDEFGH', inviteeId: uB.id }),
        ERROR_CODES.NOT_FOUND,
      );

      // Host creates a real PENDING room through existing room:create flow.
      const roomView = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      expect(roomView.status).toBe('PENDING');
      const roomCode = roomView.roomCode;

      // Validation and permission guards.
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: 'bad', inviteeId: uB.id }),
        ERROR_CODES.VALIDATION_ERROR,
      );
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uC.id }),
        ERROR_CODES.NOT_FRIENDS,
      );
      expectSocketError(
        await emitSocketAck(clientB, INVITE_EVENTS.SEND, { roomCode, inviteeId: uC.id }),
        ERROR_CODES.FORBIDDEN,
      );
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uA.id }),
        ERROR_CODES.FRIEND_SELF_REQUEST,
      );
      expect(await prisma.battleInvite.count()).toBe(0);

      // Send to friend -> 201-like success with invite, invite:new push to invitee only.
      const sent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uB.id }),
      );
      expect(sent.invite.status).toBe('PENDING');
      expect(sent.invite.version).toBe(0);
      expect(sent.invite.respondedAt).toBeNull();
      battleInviteEventPayloadSchema.parse({ invite: sent.invite });

      await vi.waitFor(() => expect(newB).toHaveLength(1));
      expect(battleInviteEventPayloadSchema.parse(newB[0])).toEqual({ invite: sent.invite });
      expect(updatedA).toHaveLength(0);
      expect(allC).toHaveLength(0);

      // Repeat send is idempotent (same id, no duplicate invite:new).
      const repeatSent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uB.id }),
      );
      expect(repeatSent.invite.id).toBe(sent.invite.id);
      await sleepMs(60);
      expect(newB).toHaveLength(1);
      expect(await prisma.battleInvite.count()).toBe(1);

      // Foreign user cannot accept, cancel or decline; receives identical 404 message and invite stays untouched.
      const errByForeign = [
        expectSocketError(
          await emitSocketAck(clientC, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id }),
          ERROR_CODES.NOT_FOUND,
        ),
        expectSocketError(
          await emitSocketAck(clientC, INVITE_EVENTS.CANCEL, { inviteId: sent.invite.id }),
          ERROR_CODES.NOT_FOUND,
        ),
        expectSocketError(
          await emitSocketAck(clientC, INVITE_EVENTS.DECLINE, { inviteId: sent.invite.id }),
          ERROR_CODES.NOT_FOUND,
        ),
      ];
      expect(new Set(errByForeign.map((e) => e.message)).size).toBe(1);
      const afterForeign = await readInviteStatus(sent.invite.id);
      expect(afterForeign?.status).toBe('PENDING');
      expect(afterForeign?.version).toBe(0);
      expect(allC).toHaveLength(0);

      // Decline by invitee + idempotent replay without push spam + incompatible transitions rejected.
      const declined = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.DECLINE, { inviteId: sent.invite.id }),
      );
      expect(declined.invite.status).toBe('DECLINED');
      expect(declined.invite.version).toBe(1);
      await vi.waitFor(() => {
        expect(updatedA).toHaveLength(1);
        expect(updatedB).toHaveLength(1);
      });
      expect(battleInviteEventPayloadSchema.parse(updatedA[0]).invite.status).toBe('DECLINED');
      expect(battleInviteEventPayloadSchema.parse(updatedB[0]).invite.status).toBe('DECLINED');

      const declineAgain = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.DECLINE, { inviteId: sent.invite.id }),
      );
      expect(declineAgain.invite.version).toBe(1);
      expect(declineAgain.invite.respondedAt).toBe(declined.invite.respondedAt);
      await sleepMs(60);
      expect(updatedA).toHaveLength(1);
      expect(updatedB).toHaveLength(1);

      expectSocketError(
        await emitSocketAck(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id }),
        ERROR_CODES.INVITE_NOT_PENDING,
      );
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.CANCEL, { inviteId: sent.invite.id }),
        ERROR_CODES.INVITE_NOT_PENDING,
      );
      const gameBeforeAccept = await prisma.game.findUnique({ where: { roomCode } });
      expect(gameBeforeAccept?.player2Id).toBeNull();

      // New invite after decline -> new row id, then accept via existing join flow.
      const sent2 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, { roomCode, inviteeId: uB.id }),
      );
      expect(sent2.invite.id).not.toBe(sent.invite.id);
      await vi.waitFor(() => expect(newB).toHaveLength(2));

      const acceptedView = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent2.invite.id }),
      );
      expect(acceptedView.roomCode).toBe(roomCode);
      expect(acceptedView.status).toBe('PENDING');
      expect(acceptedView.players.map((p) => p.id).toSorted()).toEqual([uA.id, uB.id].toSorted());

      const gameAfterAccept = await prisma.game.findUnique({ where: { roomCode } });
      expect(gameAfterAccept?.player2Id).toBe(uB.id);
      const storedAccepted = await readInviteStatus(sent2.invite.id);
      expect(storedAccepted?.status).toBe('ACCEPTED');
      expect(storedAccepted?.version).toBe(1);
      expect(storedAccepted?.respondedAt).not.toBeNull();

      await vi.waitFor(() => {
        expect(battleInviteEventPayloadSchema.parse(updatedA.at(-1)).invite.status).toBe('ACCEPTED');
        expect(battleInviteEventPayloadSchema.parse(updatedB.at(-1)).invite.status).toBe('ACCEPTED');
      });

      // Prove socket of invitee actually joined Socket.IO room and receives room:state broadcasts.
      const roomReady = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.READY, { roomCode, ready: true }),
      );
      expect(roomReady.status).toBe('PENDING');
      await vi.waitFor(() => {
        const found = roomStateB.some(
          (v) => v.roomCode === roomCode && v.players.some((p) => p.id === uA.id && p.ready),
        );
        expect(found).toBe(true);
      });

      // Idempotent accept replay on ACCEPTED invite returns RoomView without changing version/respondedAt or pushing.
      const countsBeforeReplay = { a: updatedA.length, b: updatedB.length };
      const replayAccept = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientB, INVITE_EVENTS.ACCEPT, { inviteId: sent2.invite.id }),
      );
      expect(replayAccept.roomCode).toBe(roomCode);
      await sleepMs(80);
      const afterReplay = await readInviteStatus(sent2.invite.id);
      expect(afterReplay?.version).toBe(1);
      expect(afterReplay?.respondedAt?.getTime()).toBe(storedAccepted?.respondedAt?.getTime());
      expect(updatedA).toHaveLength(countsBeforeReplay.a);
      expect(updatedB).toHaveLength(countsBeforeReplay.b);
      expect(await prisma.battleInvite.count()).toBe(2);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('expires battle invites via real TTL timers in PostgreSQL and restores timers on service start() after restart', async () => {
    const uA = await createUser('inv-ttl-a');
    const uB = await createUser('inv-ttl-b');
    const uC = await createUser('inv-ttl-c');
    for (const uid of [uB.id, uC.id]) {
      const pair = uA.id < uid ? { userLowId: uA.id, userHighId: uid } : { userLowId: uid, userHighId: uA.id };
      await prisma.friendship.create({ data: pair });
    }

    const presence = new PresenceService({ gracePeriodMs: 5_000 });
    presence.connect(uB.id, 'sock-b-ttl', 'AUTO');
    presence.connect(uC.id, 'sock-c-ttl', 'AUTO');

    const events: Array<{ userId: string; event: string; payload: unknown }> = [];
    const service1 = new InviteService({
      client: prisma,
      presenceService: presence,
      ttlMs: 250,
      emitToUser: (userId, event, payload) => events.push({ userId, event, payload }),
    });

    try {
      const game = await prisma.game.create({
        data: {
          roomCode: 'TTLROOM1',
          player1Id: uA.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 15 * 60_000),
        },
      });

      const sent = await service1.sendInvite(uA.id, game.roomCode, uB.id);
      expect(sent.created).toBe(true);

      await vi.waitFor(
        async () => {
          const row = await readInviteStatus(sent.invite.id);
          if (row?.status !== 'EXPIRED') throw new Error('not expired yet');
        },
        { timeout: 2_500, interval: 25 },
      );
      const expiredRow = await readInviteStatus(sent.invite.id);
      expect(expiredRow?.version).toBe(1);
      expect(expiredRow?.respondedAt).not.toBeNull();
      await vi.waitFor(() => {
        for (const target of [uA.id, uB.id]) {
          expect(
            events.some(
              (e) =>
                e.userId === target &&
                e.event === INVITE_EVENTS.UPDATED &&
                (e.payload as { invite: BattleInviteView }).invite.id === sent.invite.id &&
                (e.payload as { invite: BattleInviteView }).invite.status === 'EXPIRED',
            ),
          ).toBe(true);
        }
      });

      // Simulate rows left PENDING in DB after server restart: one already overdue, one expiring soon.
      const overdue = await prisma.battleInvite.create({
        data: {
          initiatorId: uA.id,
          inviteeId: uC.id,
          gameId: game.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() - 50),
        },
      });
      const future = await prisma.battleInvite.create({
        data: {
          initiatorId: uA.id,
          inviteeId: uB.id,
          gameId: game.id,
          status: 'PENDING',
          expiresAt: new Date(Date.now() + 400),
        },
      });

      const events2: Array<{ userId: string; event: string; payload: unknown }> = [];
      const service2 = new InviteService({
        client: prisma,
        presenceService: presence,
        ttlMs: 1_000,
        emitToUser: (userId, event, payload) => events2.push({ userId, event, payload }),
      });

      try {
        await service2.start();

        // Overdue row is transitioned to EXPIRED immediately by start().
        expect((await readInviteStatus(overdue.id))?.status).toBe('EXPIRED');
        await vi.waitFor(() => {
          expect(
            events2.some(
              (e) =>
                (e.payload as { invite: BattleInviteView }).invite.id === overdue.id &&
                (e.payload as { invite: BattleInviteView }).invite.status === 'EXPIRED',
            ),
          ).toBe(true);
        });

        // Future row expires by restored timer after restart (~400ms).
        await vi.waitFor(
          async () => {
            const row = await readInviteStatus(future.id);
            if (row?.status !== 'EXPIRED') throw new Error('future not expired yet');
          },
          { timeout: 2_500, interval: 25 },
        );
        await vi.waitFor(() => {
          expect(
            events2.some(
              (e) =>
                e.userId === uB.id &&
                (e.payload as { invite: BattleInviteView }).invite.id === future.id &&
                (e.payload as { invite: BattleInviteView }).invite.status === 'EXPIRED',
            ),
          ).toBe(true);
        });
      } finally {
        service2.stop();
      }
    } finally {
      service1.stop();
      presence.stop();
    }
  }, 60_000);

  it('cancels invites on invite:cancel, unfriend (both ways via HTTP DELETE) and room close with push updates', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 120, BATTLE_INVITE_TTL_MS: 30_000 });

    const uA = await createUser('inv3-a');
    const uB = await createUser('inv3-b');
    const uX = await createUser('inv3-x-offline');
    for (const uid of [uB.id, uX.id]) {
      const pair = uA.id < uid ? { userLowId: uA.id, userHighId: uid } : { userLowId: uid, userHighId: uA.id };
      await prisma.friendship.create({ data: pair });
    }

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientA = await open(uA.id);
      const clientB = await open(uB.id);
      // uX deliberately never connects (offline friend).

      const updatedB: BattleInviteView[] = [];
      const updatedA: BattleInviteView[] = [];
      const removedA: Array<{ friendId: string }> = [];
      const removedB: Array<{ friendId: string }> = [];
      const roomClosedA: unknown[] = [];

      clientA.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedA.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientB.on(INVITE_EVENTS.UPDATED, (p: unknown) => updatedB.push(battleInviteEventPayloadSchema.parse(p).invite));
      clientA.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p: unknown) =>
        removedA.push(friendsFriendRemovedPayloadSchema.parse(p)),
      );
      clientB.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p: unknown) =>
        removedB.push(friendsFriendRemovedPayloadSchema.parse(p)),
      );
      clientA.on(ROOM_EVENTS.CLOSED, (p) => roomClosedA.push(p));

      // Offline friend -> FRIEND_OFFLINE, no invite row created.
      const offlineRoom = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: offlineRoom.roomCode, inviteeId: uX.id }),
        ERROR_CODES.FRIEND_OFFLINE,
      );
      expect(await prisma.battleInvite.count()).toBe(0);

      // INVISIBLE friend is treated as offline for invites too.
      await prisma.user.update({ where: { id: uB.id }, data: { presenceMode: 'INVISIBLE' } });
      expectSocketError(
        await emitSocketAck(clientA, INVITE_EVENTS.SEND, { roomCode: offlineRoom.roomCode, inviteeId: uB.id }),
        ERROR_CODES.FRIEND_OFFLINE,
      );
      await prisma.user.update({ where: { id: uB.id }, data: { presenceMode: 'AUTO' } });

      // invite:cancel by initiator, idempotent replay, non-initiator gets 404.
      const s1 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: offlineRoom.roomCode,
          inviteeId: uB.id,
        }),
      );
      expectSocketError(
        await emitSocketAck(clientB, INVITE_EVENTS.CANCEL, { inviteId: s1.invite.id }),
        ERROR_CODES.NOT_FOUND,
      );
      const c1 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.CANCEL, { inviteId: s1.invite.id }),
      );
      expect(c1.invite.status).toBe('CANCELLED');
      expect(c1.invite.version).toBe(1);
      await vi.waitFor(() => {
        expect(updatedA.filter((v) => v.id === s1.invite.id)).toHaveLength(1);
        expect(updatedB.filter((v) => v.id === s1.invite.id)).toHaveLength(1);
      });
      const cancelReplay = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.CANCEL, { inviteId: s1.invite.id }),
      );
      expect(cancelReplay.invite.version).toBe(1);
      await sleepMs(60);
      expect(updatedA.filter((v) => v.id === s1.invite.id)).toHaveLength(1);

      // Host closes PENDING room -> active invites cancelled with push even though Game/BattleInvite rows cascade-delete.
      const roomBeforeClose = unwrapSocketOk(
        await emitSocketAck<{ closed: boolean }>(clientA, ROOM_EVENTS.LEAVE, { roomCode: offlineRoom.roomCode }),
      );
      expect(roomBeforeClose.closed).toBe(true);

      const room2View = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const sRoom = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: room2View.roomCode,
          inviteeId: uB.id,
        }),
      );
      expect(sRoom.invite.status).toBe('PENDING');

      // Second tab of host joins the room and stays inside to observe room:closed after first tab leaves.
      const secondHostClient = await open(uA.id);
      unwrapSocketOk(
        await emitSocketAck<RoomView>(secondHostClient, ROOM_EVENTS.JOIN, { roomCode: room2View.roomCode }),
      );
      const roomClosedSecondTab: unknown[] = [];
      secondHostClient.on(ROOM_EVENTS.CLOSED, (p) => roomClosedSecondTab.push(p));

      const leaveRes = unwrapSocketOk(
        await emitSocketAck<{ closed: boolean; roomCode: string }>(clientA, ROOM_EVENTS.LEAVE, {
          roomCode: room2View.roomCode,
        }),
      );
      expect(leaveRes.closed).toBe(true);
      expect(await prisma.game.findUnique({ where: { roomCode: room2View.roomCode } })).toBeNull();
      await vi.waitFor(() => expect(roomClosedSecondTab.length).toBe(1));
      void roomClosedA;
      await vi.waitFor(() => {
        expect(updatedB.some((v) => v.id === sRoom.invite.id && v.status === 'CANCELLED')).toBe(true);
        expect(updatedA.some((v) => v.id === sRoom.invite.id && v.status === 'CANCELLED')).toBe(true);
      });

      // Unfriend via real HTTP DELETE cancels active PENDING invites in BOTH directions in DB and pushes to both.
      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientA, ROOM_EVENTS.CREATE, {}));
      const roomB = unwrapSocketOk(await emitSocketAck<RoomView>(clientB, ROOM_EVENTS.CREATE, {}));
      const invAB = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientA, INVITE_EVENTS.SEND, {
          roomCode: roomA.roomCode,
          inviteeId: uB.id,
        }),
      );
      const invBA = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientB, INVITE_EVENTS.SEND, {
          roomCode: roomB.roomCode,
          inviteeId: uA.id,
        }),
      );
      expect(invAB.invite.status).toBe('PENDING');
      expect(invBA.invite.status).toBe('PENDING');

      const pairFilter = {
        OR: [
          { userLowId: uA.id, userHighId: uB.id },
          { userLowId: uB.id, userHighId: uA.id },
        ],
      };
      expect(await prisma.friendship.count({ where: pairFilter })).toBe(1);

      const delRes = await fetch(`http://127.0.0.1:${port}/api/v1/friends/${uB.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${signSocketToken(uA.id)}` },
      });
      expect(delRes.status).toBe(204);
      expect(delRes.headers.get('cache-control')).toBe('no-store');
      expect(await delRes.text()).toBe('');

      expect(await prisma.friendship.count({ where: pairFilter })).toBe(0);
      expect((await readInviteStatus(invAB.invite.id))?.status).toBe('CANCELLED');
      expect((await readInviteStatus(invBA.invite.id))?.status).toBe('CANCELLED');

      await vi.waitFor(() => {
        expect(removedA).toEqual([{ friendId: uB.id }]);
        expect(removedB).toEqual([{ friendId: uA.id }]);
      });
      await vi.waitFor(() => {
        for (const target of [invAB.invite.id, invBA.invite.id]) {
          expect(updatedA.filter((v) => v.id === target && v.status === 'CANCELLED')).toHaveLength(1);
          expect(updatedB.filter((v) => v.id === target && v.status === 'CANCELLED')).toHaveLength(1);
        }
      });
      expect(JSON.stringify(removedA) + JSON.stringify(removedB)).not.toContain('email');

      // Idempotent repeat DELETE: still 204, no extra friend:removed push.
      const delAgain = await fetch(`http://127.0.0.1:${port}/api/v1/friends/${uB.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${signSocketToken(uA.id)}` },
      });
      expect(delAgain.status).toBe(204);
      await sleepMs(80);
      expect(removedA).toHaveLength(1);
      expect(removedB).toHaveLength(1);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);

  it('enforces active-game limits on accept without touching current game, parallel accepts on two sockets, and push friend requests', async () => {
    const savedEnv = {
      AUTH_BYPASS: env.AUTH_BYPASS,
      PRESENCE_GRACE_PERIOD_MS: env.PRESENCE_GRACE_PERIOD_MS,
      BATTLE_INVITE_TTL_MS: env.BATTLE_INVITE_TTL_MS,
    };
    Object.assign(env, { AUTH_BYPASS: false, PRESENCE_GRACE_PERIOD_MS: 10_000, BATTLE_INVITE_TTL_MS: 60_000 });

    const hostA1 = await createUser('inv4-h1');
    const guestB = await createUser('inv4-guest');
    for (const uid of [guestB.id]) {
      const pair =
        hostA1.id < uid ? { userLowId: hostA1.id, userHighId: uid } : { userLowId: uid, userHighId: hostA1.id };
      await prisma.friendship.create({ data: pair });
    }

    const server = createServerInstance();
    const port = await server.start(0);
    const clients: ClientSocket[] = [];
    const open = async (uid: string) => {
      const c = await openAuthedSocket(port, uid);
      clients.push(c);
      return c;
    };

    try {
      const clientHost = await open(hostA1.id);
      const clientGuest = await open(guestB.id);

      // Guest already has own PENDING room roomB.
      const roomB = unwrapSocketOk(await emitSocketAck<RoomView>(clientGuest, ROOM_EVENTS.CREATE, {}));
      const roomA = unwrapSocketOk(await emitSocketAck<RoomView>(clientHost, ROOM_EVENTS.CREATE, {}));
      const sent = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(clientHost, INVITE_EVENTS.SEND, {
          roomCode: roomA.roomCode,
          inviteeId: guestB.id,
        }),
      );

      // Accept fails with existing active-game CONFLICT, current game and socket room membership untouched, invite stays PENDING.
      const failAck = await emitSocketAck<RoomView>(clientGuest, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id });
      const errInfo = expectSocketError(failAck, ERROR_CODES.CONFLICT);
      expect(errInfo.message).toBe('Player already has an active game');

      const gameBAfterFail = await prisma.game.findUnique({ where: { roomCode: roomB.roomCode } });
      expect(gameBAfterFail).toMatchObject({ status: 'PENDING', player1Id: guestB.id, player2Id: null });
      const gameAAfterFail = await prisma.game.findUnique({ where: { roomCode: roomA.roomCode } });
      expect(gameAAfterFail?.player2Id).toBeNull();
      expect((await readInviteStatus(sent.invite.id))?.status).toBe('PENDING');

      // Guest leaves own room and now accepts the SAME invite successfully.
      const leaveOwn = unwrapSocketOk(
        await emitSocketAck<{ closed: boolean }>(clientGuest, ROOM_EVENTS.LEAVE, { roomCode: roomB.roomCode }),
      );
      expect(leaveOwn.closed).toBe(true);
      const okView = unwrapSocketOk(
        await emitSocketAck<RoomView>(clientGuest, INVITE_EVENTS.ACCEPT, { inviteId: sent.invite.id }),
      );
      expect(okView.roomCode).toBe(roomA.roomCode);
      expect((await readInviteStatus(sent.invite.id))?.status).toBe('ACCEPTED');

      // Parallel accepts on two DIFFERENT invites by two sockets of the same user: exactly one wins, no dual room membership.
      const mHost1 = await createUser('inv4-mh1');
      const mHost2 = await createUser('inv4-mh2');
      const mGuest = await createUser('inv4-mg');
      for (const hId of [mHost1.id, mHost2.id]) {
        const pair =
          hId < mGuest.id ? { userLowId: hId, userHighId: mGuest.id } : { userLowId: mGuest.id, userHighId: hId };
        await prisma.friendship.create({ data: pair });
      }
      const mClientH1 = await open(mHost1.id);
      const mClientH2 = await open(mHost2.id);
      const sockG1 = await open(mGuest.id);
      const sockG2 = await open(mGuest.id);
      const serverPresence = server.app.get('presenceService') as PresenceService;
      await vi.waitFor(() => expect(serverPresence.isPresent(mGuest.id)).toBe(true));

      const mRoom1 = unwrapSocketOk(await emitSocketAck<RoomView>(mClientH1, ROOM_EVENTS.CREATE, {}));
      const mRoom2 = unwrapSocketOk(await emitSocketAck<RoomView>(mClientH2, ROOM_EVENTS.CREATE, {}));
      const invM1 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(mClientH1, INVITE_EVENTS.SEND, {
          roomCode: mRoom1.roomCode,
          inviteeId: mGuest.id,
        }),
      ).invite;
      const invM2 = unwrapSocketOk(
        await emitSocketAck<{ invite: BattleInviteView }>(mClientH2, INVITE_EVENTS.SEND, {
          roomCode: mRoom2.roomCode,
          inviteeId: mGuest.id,
        }),
      ).invite;
      const [res1, res2] = await Promise.all([
        emitSocketAck<RoomView>(sockG1, INVITE_EVENTS.ACCEPT, { inviteId: invM1.id }),
        emitSocketAck<RoomView>(sockG2, INVITE_EVENTS.ACCEPT, { inviteId: invM2.id }),
      ]);

      const successes = [res1, res2].filter((r) => r.success);
      const failures = [res1, res2].filter((r) => !r.success);
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      expect(failures[0]).toMatchObject({
        success: false,
        code: ERROR_CODES.CONFLICT,
        message: 'Player already has an active game',
      });

      expect(await prisma.game.count({ where: { player2Id: mGuest.id, status: 'PENDING' } })).toBe(1);
      const stM1 = await readInviteStatus(invM1.id);
      const stM2 = await readInviteStatus(invM2.id);
      expect([stM1?.status, stM2?.status].toSorted()).toEqual(['ACCEPTED', 'PENDING']);
      // Guest is in exactly the room of the ACCEPTED invite.
      const acceptedInviteId = stM1?.status === 'ACCEPTED' ? invM1.id : invM2.id;
      const guestGame = await prisma.game.findFirst({ where: { player2Id: mGuest.id, status: 'PENDING' } });
      expect(guestGame).not.toBeNull();
      void acceptedInviteId;
      const acceptedRow = await prisma.battleInvite.findUnique({
        where: { id: stM1?.status === 'ACCEPTED' ? invM1.id : invM2.id },
        select: { gameId: true },
      });
      expect(acceptedRow?.gameId).toBe(guestGame?.id);

      // Friend request realtime push events over HTTP -> sockets (new, updated accept/decline, friend:removed, outsider isolation).
      const senderU = await createUser('rt-req-s');
      const recvU = await createUser('rt-req-r');
      const outsiderU = await createUser('rt-req-out');
      const sSock = await open(senderU.id);
      const rSock = await open(recvU.id);
      const oSock = await open(outsiderU.id);

      const newR: FriendRequestEventPayload[] = [];
      const newS: FriendRequestEventPayload[] = [];
      const updR: FriendRequestEventPayload[] = [];
      const updS: FriendRequestEventPayload[] = [];
      const outAll: unknown[] = [];
      const remS: Array<{ friendId: string }> = [];
      const remR: Array<{ friendId: string }> = [];

      sSock.on(FRIENDS_EVENTS.REQUEST_NEW, (p) => newS.push(friendRequestEventPayloadSchema.parse(p)));
      rSock.on(FRIENDS_EVENTS.REQUEST_NEW, (p) => newR.push(friendRequestEventPayloadSchema.parse(p)));
      sSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p) => updS.push(friendRequestEventPayloadSchema.parse(p)));
      rSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p) => updR.push(friendRequestEventPayloadSchema.parse(p)));
      sSock.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p) => remS.push(friendsFriendRemovedPayloadSchema.parse(p)));
      rSock.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p) => remR.push(friendsFriendRemovedPayloadSchema.parse(p)));
      oSock.on(FRIENDS_EVENTS.REQUEST_NEW, (p) => outAll.push(p));
      oSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p) => outAll.push(p));
      oSock.on(FRIENDS_EVENTS.FRIEND_REMOVED, (p) => outAll.push(p));

      const createReqHttp = async (fromId: string, displayName: string) => {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/friends/requests`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${signSocketToken(fromId)}` },
          body: JSON.stringify({ displayName }),
        });
        return { status: res.status, body: await res.json() };
      };

      const createdHttp = await createReqHttp(senderU.id, recvU.displayName);
      expect(createdHttp.status).toBe(201);
      const reqId = createdHttp.body.data.request.id as string;
      await vi.waitFor(() => expect(newR).toHaveLength(1));
      expect(newR[0]?.request.id).toBe(reqId);
      expect(newS).toHaveLength(0);
      expect(JSON.stringify(newR[0])).not.toContain('email');
      expect(outAll).toHaveLength(0);

      // Repeat POST -> no duplicate request:new push.
      const repeatHttp = await createReqHttp(senderU.id, recvU.displayName);
      expect(repeatHttp.status).toBe(200);
      await sleepMs(60);
      expect(newR).toHaveLength(1);

      // Decline -> both receive request:updated with DECLINED.
      const declineHttp = await fetch(`http://127.0.0.1:${port}/api/v1/friends/requests/${reqId}/decline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${signSocketToken(recvU.id)}` },
      });
      expect(declineHttp.status).toBe(200);
      await vi.waitFor(() => {
        expect(updR).toHaveLength(1);
        expect(updS).toHaveLength(1);
      });
      expect(updR[0]?.request.status).toBe('DECLINED');
      expect(updS[0]?.request.status).toBe('DECLINED');

      // Fresh request + accept -> both receive request:updated ACCEPTED.
      const created2 = await createReqHttp(senderU.id, recvU.displayName);
      const reqId2 = created2.body.data.request.id as string;
      await vi.waitFor(() => expect(newR).toHaveLength(2));
      const acceptHttp = await fetch(`http://127.0.0.1:${port}/api/v1/friends/requests/${reqId2}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${signSocketToken(recvU.id)}` },
      });
      expect(acceptHttp.status).toBe(200);
      await vi.waitFor(() => {
        expect(updR.at(-1)?.request.status).toBe('ACCEPTED');
        expect(updS.at(-1)?.request.status).toBe('ACCEPTED');
      });
      expect(updR.at(-1)?.request.id).toBe(reqId2);

      // Cross auto-accept over HTTP -> request:updated to both without request:new for second sender.
      const wUser = await createUser('rt-cross-w');
      const zUser = await createUser('rt-cross-z');
      const wSock = await open(wUser.id);
      const zSock = await open(zUser.id);
      const wUpd: string[] = [];
      const zUpd: string[] = [];
      wSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p: unknown) =>
        wUpd.push(friendRequestEventPayloadSchema.parse(p).request.status),
      );
      zSock.on(FRIENDS_EVENTS.REQUEST_UPDATED, (p: unknown) =>
        zUpd.push(friendRequestEventPayloadSchema.parse(p).request.status),
      );
      const firstW = await createReqHttp(wUser.id, zUser.displayName);
      expect(firstW.status).toBe(201);
      const crossZ = await createReqHttp(zUser.id, wUser.displayName);
      expect(crossZ.status).toBe(200);
      expect(crossZ.body.data.request.status).toBe('ACCEPTED');
      await vi.waitFor(() => {
        expect(wUpd).toContain('ACCEPTED');
        expect(zUpd).toContain('ACCEPTED');
      });

      // DELETE friendship between senderU/recvU -> friend:removed to each with own friendId and 0 outsider events.
      const delHttp = await fetch(`http://127.0.0.1:${port}/api/v1/friends/${recvU.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${signSocketToken(senderU.id)}` },
      });
      expect(delHttp.status).toBe(204);
      await vi.waitFor(() => {
        expect(remS).toEqual([{ friendId: recvU.id }]);
        expect(remR).toEqual([{ friendId: senderU.id }]);
      });
      expect(outAll).toHaveLength(0);
    } finally {
      for (const client of clients) {
        client.removeAllListeners();
        client.disconnect();
      }
      await server.stop();
      Object.assign(env, savedEnv);
    }
  }, 60_000);
});
