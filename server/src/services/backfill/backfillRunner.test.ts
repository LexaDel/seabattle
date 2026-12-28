import { describe, expect, it, vi } from 'vitest';

import type { LegacyGameRecord } from '../analytics/gameAudit/index.js';
import type {
  BackfillBatchReport,
  BackfillCheckpointState,
  BackfillStore,
  BackfillTransaction,
  ExistingMatchRecord,
  LegacyMatchPlan,
} from './index.js';

import { createLegacyMatchPlan, runBackfill, sanitizeBackfillError } from './index.js';

const now = new Date('2026-12-28T12:00:00.000Z');

function game(id: string, overrides: Partial<LegacyGameRecord> = {}): LegacyGameRecord {
  return {
    id,
    status: 'FINISHED',
    player1Id: 'p1',
    player2Id: 'p2',
    winnerId: 'p1',
    startedAt: new Date('2026-12-28T10:00:00.000Z'),
    finishedAt: new Date('2026-12-28T10:05:30.000Z'),
    ...overrides,
  };
}

function planFor(gameRecord: LegacyGameRecord): LegacyMatchPlan {
  const plan = createLegacyMatchPlan(gameRecord, now);

  if (plan.category !== 'eligible') {
    throw new Error('Expected eligible plan');
  }

  return plan.match;
}

function existingFromPlan(plan: LegacyMatchPlan, overrides: Partial<ExistingMatchRecord> = {}): ExistingMatchRecord {
  return {
    id: `match-${plan.gameId}`,
    gameId: plan.gameId,
    mode: plan.mode,
    status: plan.status,
    source: plan.source,
    startedAt: plan.startedAt,
    finishedAt: plan.finishedAt,
    durationSec: plan.durationSec,
    dataVersion: plan.dataVersion,
    participants: plan.participants.map((participant) => ({
      userId: participant.userId,
      side: participant.side,
      result: participant.result,
    })),
    ...overrides,
  };
}

interface FailureContext {
  transactionAttempt: number;
  createIndex: number;
  gameId: string;
}

interface TestStoreOptions {
  games?: LegacyGameRecord[];
  initialMatches?: ExistingMatchRecord[];
  checkpoint?: BackfillCheckpointState | null;
  failCreate?: (context: FailureContext) => Error | null;
  failSaveCheckpoint?: (checkpoint: BackfillCheckpointState) => Error | null;
}

interface TestStore extends BackfillStore {
  state: {
    checkpoint: BackfillCheckpointState | null;
    matches: Map<string, ExistingMatchRecord>;
  };
  readCalls: Array<{ cursor: string | null; limit: number }>;
  transactionCalls: number;
  saveCheckpointCalls: BackfillCheckpointState[];
}

function createTestStore(options: TestStoreOptions = {}): TestStore {
  const games = (options.games ?? []).toSorted((left, right) => left.id.localeCompare(right.id));
  const state: TestStore['state'] = {
    checkpoint: options.checkpoint ? { ...options.checkpoint } : null,
    matches: new Map((options.initialMatches ?? []).map((match) => [match.gameId, match])),
  };
  const readCalls: TestStore['readCalls'] = [];
  const saveCheckpointCalls: BackfillCheckpointState[] = [];
  let transactionCalls = 0;

  const persistCheckpoint = (checkpoint: BackfillCheckpointState): void => {
    state.checkpoint = { ...checkpoint };
    saveCheckpointCalls.push({ ...checkpoint });
  };

  const store: TestStore = {
    state,
    readCalls,
    transactionCalls: 0,
    saveCheckpointCalls,
    async getCheckpoint() {
      return state.checkpoint ? { ...state.checkpoint } : null;
    },
    async saveCheckpoint(checkpoint) {
      const error = options.failSaveCheckpoint?.(checkpoint);

      if (error) {
        throw error;
      }

      persistCheckpoint(checkpoint);
    },
    async runBatchTransaction(operation) {
      transactionCalls += 1;
      store.transactionCalls = transactionCalls;
      const checkpointSnapshot = state.checkpoint ? { ...state.checkpoint } : null;
      const matchesSnapshot = new Map(state.matches);
      let createIndex = 0;

      const tx: BackfillTransaction = {
        async fetchGamesBatch(cursor, limit) {
          readCalls.push({ cursor, limit });
          const filtered = cursor === null ? games : games.filter((candidate) => candidate.id > cursor);

          return filtered.slice(0, limit);
        },
        async findMatchesByGameIds(gameIds) {
          return gameIds
            .map((gameId) => state.matches.get(gameId))
            .filter((match): match is ExistingMatchRecord => match !== undefined);
        },
        async createLegacyMatch(plan) {
          createIndex += 1;

          if (state.matches.has(plan.gameId)) {
            const error = new Error('Unique constraint') as Error & { code?: string };
            error.name = 'PrismaClientKnownRequestError';
            error.code = 'P2002';
            throw error;
          }

          state.matches.set(plan.gameId, existingFromPlan(plan));
          const error = options.failCreate?.({
            transactionAttempt: transactionCalls,
            createIndex,
            gameId: plan.gameId,
          });

          if (error) {
            throw error;
          }
        },
        async saveCheckpoint(checkpoint) {
          persistCheckpoint(checkpoint);
        },
      };

      try {
        return await operation(tx);
      } catch (error) {
        state.checkpoint = checkpointSnapshot;
        state.matches = matchesSnapshot;
        throw error;
      }
    },
  };

  return store;
}

function createClock(): () => Date {
  let current = new Date('2026-12-28T12:00:00.000Z').getTime();

  return () => {
    const value = new Date(current);
    current += 1_000;
    return value;
  };
}

describe('runBackfill', () => {
  it('completes an empty database and writes a COMPLETED checkpoint', async () => {
    const store = createTestStore();

    const report = await runBackfill(store, { now: createClock() });

    expect(report).toMatchObject({
      jobName: 'matches-backfill',
      readOnly: false,
      status: 'COMPLETED',
      stopped: false,
      retries: 0,
      totals: {
        batches: 0,
        games: 0,
        processed: 0,
        skipped: 0,
        conflicts: 0,
        reasons: {},
      },
      batches: [],
      checkpoint: {
        cursor: null,
        status: 'COMPLETED',
        processed: 0,
        skipped: 0,
        conflicts: 0,
        lastError: null,
      },
    });
    expect(report.checkpoint.finishedAt).not.toBeNull();
    expect(store.state.checkpoint?.status).toBe('COMPLETED');
  });

  it('processes batches, classifies records, persists plans, and emits batch reports', async () => {
    const store = createTestStore({
      games: [
        game('g1'),
        game('g2', { status: 'PENDING' }),
        game('g3', { winnerId: null }),
        game('g4', { winnerId: 'outsider' }),
        game('g5', { status: 'FORFEITED', winnerId: 'p2' }),
      ],
    });
    const batches: BackfillBatchReport[] = [];
    const clock = createClock();

    const report = await runBackfill(store, {
      batchSize: 2,
      now: clock,
      onBatch: (batch) => batches.push(batch),
    });

    expect(report.status).toBe('COMPLETED');
    expect(report.totals).toEqual({
      batches: 3,
      games: 5,
      processed: 2,
      skipped: 2,
      conflicts: 1,
      reasons: {
        status_pending: 1,
        missing_winner: 1,
        winner_not_participant: 1,
      },
    });
    expect(report.checkpoint).toMatchObject({
      cursor: 'g5',
      batchSize: 2,
      status: 'COMPLETED',
      processed: 2,
      skipped: 2,
      conflicts: 1,
      lastError: null,
    });
    expect(report.checkpoint.finishedAt).not.toBeNull();
    expect(batches).toHaveLength(3);
    expect(batches.map((batch) => ({ batchNumber: batch.batchNumber, games: batch.games }))).toEqual([
      { batchNumber: 1, games: 2 },
      { batchNumber: 2, games: 2 },
      { batchNumber: 3, games: 1 },
    ]);
    expect(batches[0]).toMatchObject({
      processed: 1,
      skipped: 1,
      conflicts: 0,
      reasons: { status_pending: 1 },
      cursor: 'g2',
    });
    expect(batches[1]).toMatchObject({
      processed: 0,
      skipped: 1,
      conflicts: 1,
      reasons: { missing_winner: 1, winner_not_participant: 1 },
      cursor: 'g4',
    });
    expect(batches[2]).toMatchObject({
      processed: 1,
      skipped: 0,
      conflicts: 0,
      reasons: {},
      cursor: 'g5',
    });
    expect(store.state.matches.get('g1')).toMatchObject({
      gameId: 'g1',
      source: 'BACKFILL',
      status: 'FINISHED',
      participants: [
        { userId: 'p1', side: 'PLAYER1', result: 'WIN' },
        { userId: 'p2', side: 'PLAYER2', result: 'LOSS' },
      ],
    });
    expect(store.state.matches.get('g5')).toMatchObject({
      gameId: 'g5',
      status: 'FORFEITED',
      participants: [
        { userId: 'p1', side: 'PLAYER1', result: 'LOSS' },
        { userId: 'p2', side: 'PLAYER2', result: 'WIN' },
      ],
    });
  });

  it('stops between batches and resumes from the checkpoint without duplicates', async () => {
    const games = [game('g1'), game('g2'), game('g3'), game('g4')];
    const store = createTestStore({ games });

    const first = await runBackfill(store, {
      batchSize: 2,
      maxBatches: 1,
      now: createClock(),
    });

    expect(first).toMatchObject({
      status: 'IDLE',
      stopped: true,
      totals: { batches: 1, games: 2, processed: 2 },
      checkpoint: { cursor: 'g2', status: 'IDLE', processed: 2, finishedAt: null },
    });
    expect([...store.state.matches.keys()]).toEqual(['g1', 'g2']);

    const second = await runBackfill(store, {
      batchSize: 2,
      maxBatches: 1,
      now: createClock(),
    });

    expect(second).toMatchObject({
      status: 'IDLE',
      stopped: true,
      totals: { batches: 1, games: 2, processed: 2 },
      checkpoint: { cursor: 'g4', status: 'IDLE', processed: 4, skipped: 0, conflicts: 0 },
    });
    expect([...store.state.matches.keys()]).toEqual(['g1', 'g2', 'g3', 'g4']);

    const final = await runBackfill(store, { batchSize: 2, now: createClock() });

    expect(final).toMatchObject({
      status: 'COMPLETED',
      stopped: false,
      totals: { batches: 0, games: 0, processed: 0 },
      checkpoint: { cursor: 'g4', status: 'COMPLETED', processed: 4 },
    });
    expect(store.state.matches.size).toBe(4);
    expect(store.saveCheckpointCalls.at(-1)).toMatchObject({
      status: 'COMPLETED',
      cursor: 'g4',
      processed: 4,
    });
  });

  it('stops before the first batch when shouldStop is already set', async () => {
    const store = createTestStore({ games: [game('g1')] });

    const report = await runBackfill(store, {
      shouldStop: () => true,
      now: createClock(),
    });

    expect(report).toMatchObject({
      status: 'IDLE',
      stopped: true,
      totals: { batches: 0, games: 0 },
      checkpoint: { status: 'IDLE', cursor: null, finishedAt: null },
    });
    expect(store.transactionCalls).toBe(0);
  });

  it('stops after a completed batch when shouldStop becomes true from onBatch', async () => {
    const store = createTestStore({ games: [game('g1'), game('g2'), game('g3')] });
    let stop = false;

    const report = await runBackfill(store, {
      batchSize: 2,
      shouldStop: () => stop,
      onBatch: () => {
        stop = true;
      },
      now: createClock(),
    });

    expect(report).toMatchObject({
      status: 'IDLE',
      stopped: true,
      totals: { batches: 1, games: 2, processed: 2 },
      checkpoint: { cursor: 'g2', processed: 2, status: 'IDLE' },
    });
  });

  it('skips existing LIVE and matching BACKFILL matches and reports version conflicts', async () => {
    const gameRecords = [game('g1'), game('g2'), game('g3'), game('g4')];
    const g1Live = planFor(gameRecords[0]!);
    const g2Backfill = planFor(gameRecords[1]!);
    const g3Conflicting = planFor(gameRecords[2]!);
    const store = createTestStore({
      games: gameRecords,
      initialMatches: [
        existingFromPlan(g1Live, { source: 'LIVE' }),
        existingFromPlan(g2Backfill),
        existingFromPlan(g3Conflicting, { dataVersion: 2 }),
      ],
    });

    const report = await runBackfill(store, { batchSize: 2, now: createClock() });

    expect(report.totals).toEqual({
      batches: 2,
      games: 4,
      processed: 1,
      skipped: 2,
      conflicts: 1,
      reasons: {
        existing_live_match: 1,
        existing_backfill_match: 1,
        existing_data_version_mismatch: 1,
      },
    });
    expect(report.status).toBe('COMPLETED');
    expect([...store.state.matches.keys()]).toEqual(['g1', 'g2', 'g3', 'g4']);
    expect(store.state.matches.get('g3')?.dataVersion).toBe(2);
  });

  it('retries a failed transaction with linear backoff and rolls back partial writes', async () => {
    const store = createTestStore({
      games: [game('g1'), game('g2'), game('g3')],
      failCreate: ({ transactionAttempt, gameId }) =>
        transactionAttempt <= 2 && gameId === 'g2' ? new Error('temporary failure') : null,
    });
    const sleep = vi.fn(async () => {});

    const report = await runBackfill(store, {
      batchSize: 2,
      maxRetries: 2,
      retryDelayMs: 50,
      sleep,
      now: createClock(),
    });

    expect(report.status).toBe('COMPLETED');
    expect(report.retries).toBe(2);
    expect(sleep.mock.calls).toEqual([[50], [100]]);
    expect(report.totals).toMatchObject({
      batches: 2,
      games: 3,
      processed: 3,
      skipped: 0,
      conflicts: 0,
    });
    expect(store.transactionCalls).toBe(5);
    expect([...store.state.matches.keys()]).toEqual(['g1', 'g2', 'g3']);
    expect(store.state.checkpoint).toMatchObject({
      status: 'COMPLETED',
      cursor: 'g3',
      processed: 3,
    });
  });

  it('marks the job FAILED after retries are exhausted, rolls back the batch, and resumes later', async () => {
    let fail = true;
    const failingError = Object.assign(new Error('unique'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2002',
    });
    const store = createTestStore({
      games: [game('g1'), game('g2'), game('g3')],
      failCreate: ({ gameId }) => (fail && gameId === 'g2' ? failingError : null),
    });
    const firstStartedAt = new Date('2026-12-28T12:00:00.000Z');

    const failed = await runBackfill(store, {
      batchSize: 2,
      maxRetries: 1,
      retryDelayMs: 10,
      sleep: async () => {},
      now: () => firstStartedAt,
    });

    expect(failed).toMatchObject({
      status: 'FAILED',
      stopped: false,
      retries: 1,
      batches: [],
      totals: { batches: 0, games: 0, processed: 0, skipped: 0, conflicts: 0 },
      checkpoint: {
        status: 'FAILED',
        cursor: null,
        processed: 0,
        skipped: 0,
        conflicts: 0,
        lastError: 'PrismaClientKnownRequestError (P2002)',
      },
    });
    expect(failed.checkpoint.startedAt?.toISOString()).toBe(firstStartedAt.toISOString());
    expect(failed.checkpoint.finishedAt).toBeNull();
    expect(store.state.matches.size).toBe(0);
    expect(store.state.checkpoint).toMatchObject({
      status: 'FAILED',
      lastError: 'PrismaClientKnownRequestError (P2002)',
    });

    fail = false;
    const resumed = await runBackfill(store, {
      batchSize: 2,
      maxRetries: 1,
      sleep: async () => {},
      now: createClock(),
    });

    expect(resumed.status).toBe('COMPLETED');
    expect(resumed.checkpoint).toMatchObject({
      status: 'COMPLETED',
      cursor: 'g3',
      processed: 3,
      lastError: null,
    });
    expect(resumed.checkpoint.startedAt?.toISOString()).toBe(firstStartedAt.toISOString());
    expect(store.state.matches.size).toBe(3);
  });

  it('uses default clock and timer sleep during a retry', async () => {
    let failedOnce = false;
    const store = createTestStore({
      games: [
        game('g1', {
          startedAt: new Date('2026-12-01T10:00:00.000Z'),
          finishedAt: new Date('2026-12-01T10:05:00.000Z'),
        }),
      ],
      failCreate: () => {
        if (!failedOnce) {
          failedOnce = true;
          return new Error('transient');
        }

        return null;
      },
    });

    const report = await runBackfill(store, { retryDelayMs: 0 });

    expect(report.status).toBe('COMPLETED');
    expect(report.retries).toBe(1);
    expect(Number.isNaN(Date.parse(report.startedAt))).toBe(false);
  });

  it('returns the stored FAILED checkpoint even if saving the failure checkpoint also fails', async () => {
    const store = createTestStore({
      games: [game('g1')],
      failCreate: () => new Error('write failed'),
      failSaveCheckpoint: (checkpoint) =>
        checkpoint.status === 'FAILED' ? new Error('checkpoint write failed') : null,
    });

    const report = await runBackfill(store, {
      maxRetries: 0,
      now: createClock(),
    });

    expect(report.status).toBe('FAILED');
    expect(report.checkpoint.lastError).toBe('Error');
  });

  it('returns an existing COMPLETED checkpoint without work and supports restart', async () => {
    const completedCheckpoint: BackfillCheckpointState = {
      jobName: 'matches-backfill',
      cursor: 'g1',
      status: 'COMPLETED',
      batchSize: 100,
      processed: 7,
      skipped: 2,
      conflicts: 1,
      startedAt: new Date('2026-12-28T09:00:00.000Z'),
      finishedAt: new Date('2026-12-28T09:05:00.000Z'),
      lastError: null,
    };
    const store = createTestStore({
      games: [game('g1')],
      checkpoint: completedCheckpoint,
    });

    const skipped = await runBackfill(store, { now: createClock() });

    expect(skipped.status).toBe('COMPLETED');
    expect(skipped.totals).toMatchObject({ batches: 0, processed: 0 });
    expect(skipped.checkpoint).toMatchObject({
      processed: 7,
      skipped: 2,
      conflicts: 1,
    });
    expect(store.transactionCalls).toBe(0);
    expect(store.saveCheckpointCalls).toHaveLength(0);

    const restarted = await runBackfill(store, {
      restart: true,
      now: createClock(),
    });

    expect(restarted.status).toBe('COMPLETED');
    expect(restarted.checkpoint).toMatchObject({
      cursor: 'g1',
      processed: 1,
      skipped: 0,
      conflicts: 0,
    });
    expect(restarted.checkpoint.startedAt?.toISOString()).not.toBe(completedCheckpoint.startedAt?.toISOString());
    expect(store.state.matches.has('g1')).toBe(true);
  });

  it('resumes an existing checkpoint with no startedAt', async () => {
    const store = createTestStore({
      games: [],
      checkpoint: {
        jobName: 'matches-backfill',
        cursor: null,
        status: 'IDLE',
        batchSize: 10,
        processed: 0,
        skipped: 0,
        conflicts: 0,
        startedAt: null,
        finishedAt: null,
        lastError: 'previous error',
      },
    });
    const clock = createClock();

    const report = await runBackfill(store, { now: clock });

    expect(report.status).toBe('COMPLETED');
    expect(report.checkpoint.startedAt?.toISOString()).toBe('2026-12-28T12:00:00.000Z');
    expect(report.checkpoint.lastError).toBeNull();
  });

  it('uses custom job names and validates options before reading the store', async () => {
    const store = createTestStore();
    const getCheckpoint = vi.spyOn(store, 'getCheckpoint');

    await expect(runBackfill(store, { jobName: 'custom' })).resolves.toMatchObject({
      jobName: 'custom',
    });

    getCheckpoint.mockClear();

    await expect(runBackfill(store, { batchSize: 0 })).rejects.toThrow(RangeError);
    await expect(runBackfill(store, { maxRetries: 11 })).rejects.toThrow(RangeError);
    await expect(runBackfill(store, { retryDelayMs: -1 })).rejects.toThrow(RangeError);
    await expect(runBackfill(store, { maxBatches: 0 })).rejects.toThrow(RangeError);
    expect(getCheckpoint).not.toHaveBeenCalled();
  });
});

describe('sanitizeBackfillError', () => {
  it('keeps only a safe error name and code without messages or private data', () => {
    expect(sanitizeBackfillError('secret string')).toBe('Unknown error');
    expect(sanitizeBackfillError(null)).toBe('Unknown error');
    expect(sanitizeBackfillError({})).toBe('Error');
    expect(sanitizeBackfillError({ name: 'CustomError' })).toBe('CustomError');
    expect(sanitizeBackfillError({ name: 'PrismaClientKnownRequestError', code: 'P2002' })).toBe(
      'PrismaClientKnownRequestError (P2002)',
    );
    expect(sanitizeBackfillError({ name: 'Bad Name', code: 'bad code' })).toBe('Error');
    expect(sanitizeBackfillError({ name: 42, code: '42P01' })).toBe('Error (42P01)');
  });
});
