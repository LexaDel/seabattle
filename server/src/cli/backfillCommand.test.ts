import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LegacyGameRecord } from '../services/analytics/gameAudit/index.js';
import type { BackfillCheckpointState, BackfillStore, BackfillTransaction } from '../services/backfill/index.js';
import type { BackfillCommandDeps } from './model.js';

import { runBackfillCommand } from './backfillCommand.js';
import { createBackfillCommandDeps } from './backfillCommandDeps.js';

function game(id: string): LegacyGameRecord {
  return {
    id,
    status: 'FINISHED',
    player1Id: 'p1',
    player2Id: 'p2',
    winnerId: 'p1',
    startedAt: new Date('2026-12-01T10:00:00.000Z'),
    finishedAt: new Date('2026-12-01T10:05:00.000Z'),
  };
}

interface HarnessOptions {
  env?: Record<string, string | undefined>;
  games?: LegacyGameRecord[];
  transactionError?: Error | null;
  getCheckpointError?: Error | null;
  disconnectError?: Error | null;
  triggerSignalOnStartSave?: 'SIGINT' | 'SIGTERM';
  writeFileError?: Error | null;
}

function createHarness(options: HarnessOptions = {}) {
  const games = options.games ?? [];
  const stdout: string[] = [];
  const stderr: string[] = [];
  const listeners = new Map<string, () => void>();
  const added: string[] = [];
  const removed: string[] = [];
  const writeReportFile = vi.fn(async () => {
    if (options.writeFileError) {
      throw options.writeFileError;
    }
  });
  const disconnect = vi.fn(async () => {
    if (options.disconnectError) {
      throw options.disconnectError;
    }
  });

  let checkpoint: BackfillCheckpointState | null = null;
  let saveCount = 0;

  const store: BackfillStore = {
    async getCheckpoint(jobName) {
      if (options.getCheckpointError) {
        throw options.getCheckpointError;
      }

      return checkpoint && checkpoint.jobName === jobName ? { ...checkpoint } : null;
    },
    async saveCheckpoint(next) {
      checkpoint = { ...next };
      saveCount += 1;

      if (saveCount === 1 && options.triggerSignalOnStartSave) {
        listeners.get(options.triggerSignalOnStartSave)?.();
      }
    },
    async runBatchTransaction(operation) {
      if (options.transactionError) {
        throw options.transactionError;
      }

      const tx: BackfillTransaction = {
        fetchGamesBatch: async (cursor) =>
          cursor === null ? games : games.filter((candidate) => candidate.id > cursor),
        findMatchesByGameIds: async () => [],
        createLegacyMatch: async () => {},
        saveCheckpoint: async (next) => {
          checkpoint = { ...next };
        },
      };

      return operation(tx);
    },
  };

  const createRunner = vi.fn((_databaseUrl: string) => ({ store, disconnect }));
  const deps: BackfillCommandDeps = {
    env: options.env ?? {},
    createRunner,
    now: () => new Date('2026-12-29T12:00:00.000Z'),
    sleep: vi.fn(async () => {}),
    addSignalListener: vi.fn((signal: string, listener: () => void) => {
      added.push(signal);
      listeners.set(signal, listener);
    }),
    removeSignalListener: vi.fn((signal: string, listener: () => void) => {
      removed.push(signal);
      if (listeners.get(signal) === listener) {
        listeners.delete(signal);
      }
    }),
    writeReportFile,
    stdout: (text) => {
      stdout.push(text);
    },
    stderr: (text) => {
      stderr.push(text);
    },
  };

  return {
    deps,
    stdout,
    stderr,
    listeners,
    added,
    removed,
    writeReportFile,
    disconnect,
    createRunner,
  };
}

describe('runBackfillCommand', () => {
  it('uses safe defaults, writes JSON to stdout, and cleans up listeners and client', async () => {
    const h = createHarness({ games: [game('g1')] });

    const code = await runBackfillCommand(h.deps);

    expect(code).toBe(0);
    expect(h.createRunner).toHaveBeenCalledWith('postgresql://seabattle:seabattle@localhost:5432/seabattle');
    const report = JSON.parse(h.stdout.join('')) as { status: string; totals: { processed: number } };
    expect(report.status).toBe('COMPLETED');
    expect(report.totals.processed).toBe(1);
    expect(h.writeReportFile).not.toHaveBeenCalled();
    expect(h.added).toEqual(['SIGINT', 'SIGTERM']);
    expect(h.removed).toEqual(['SIGINT', 'SIGTERM']);
    expect(h.listeners.size).toBe(0);
    expect(h.disconnect).toHaveBeenCalledTimes(1);
    expect(h.stderr.some((line) => line.startsWith('[backfill] batch=1 games=1 processed=1'))).toBe(true);
  });

  it('passes custom options, writes the report file matching stdout, and returns 0', async () => {
    const h = createHarness({
      env: {
        DATABASE_URL: 'postgresql://custom:5432/db',
        BACKFILL_JOB_NAME: '  custom-job  ',
        BACKFILL_BATCH_SIZE: '2',
        BACKFILL_MAX_RETRIES: '0',
        BACKFILL_RETRY_DELAY_MS: '0',
        BACKFILL_RESTART: 'yes',
        BACKFILL_REPORT_PATH: ' reports/run.json ',
      },
      games: [game('g1'), game('g2')],
    });

    expect(await runBackfillCommand(h.deps)).toBe(0);
    expect(h.createRunner).toHaveBeenCalledWith('postgresql://custom:5432/db');
    expect(h.writeReportFile).toHaveBeenCalledTimes(1);
    expect(h.writeReportFile).toHaveBeenCalledWith('reports/run.json', h.stdout.join(''));
  });

  it('returns 1 when the backfill run finishes with FAILED status', async () => {
    const h = createHarness({
      env: { BACKFILL_MAX_RETRIES: '0' },
      games: [game('g1')],
      transactionError: new Error('write failure with private details'),
    });

    expect(await runBackfillCommand(h.deps)).toBe(1);
    const report = JSON.parse(h.stdout.join('')) as { status: string; checkpoint: { lastError: string } };
    expect(report.status).toBe('FAILED');
    expect(report.checkpoint.lastError).toBe('Error');
    expect(h.disconnect).toHaveBeenCalledTimes(1);
    expect(h.removed).toEqual(['SIGINT', 'SIGTERM']);
  });

  it('handles SIGINT and SIGTERM by setting stopRequested before the next batch', async () => {
    const intHarness = createHarness({
      games: [game('g1'), game('g2')],
      triggerSignalOnStartSave: 'SIGINT',
    });
    const intCode = await runBackfillCommand(intHarness.deps);
    expect(intCode).toBe(0);
    expect(JSON.parse(intHarness.stdout.join(''))).toMatchObject({
      status: 'IDLE',
      stopped: true,
      totals: { batches: 0 },
    });
    expect(intHarness.stderr.join('')).toContain('stop requested; finishing current batch');

    const termHarness = createHarness({
      env: { BACKFILL_MAX_BATCHES: '2' },
      games: [game('g1')],
      triggerSignalOnStartSave: 'SIGTERM',
    });
    await runBackfillCommand(termHarness.deps);
    expect(JSON.parse(termHarness.stdout.join(''))).toMatchObject({
      status: 'IDLE',
      stopped: true,
    });
  });

  it.each([
    [{ BACKFILL_BATCH_SIZE: '0' }, 'BACKFILL_BATCH_SIZE must be an integer between 1 and 10000'],
    [{ BACKFILL_BATCH_SIZE: '10abc' }, 'BACKFILL_BATCH_SIZE must be an integer between 1 and 10000'],
    [{ BACKFILL_MAX_RETRIES: '11' }, 'maxRetries must be an integer'],
    [{ BACKFILL_RETRY_DELAY_MS: 'abc' }, 'BACKFILL_RETRY_DELAY_MS must be an integer'],
    [{ BACKFILL_MAX_BATCHES: '0' }, 'BACKFILL_MAX_BATCHES must be a positive integer'],
    [{ BACKFILL_RESTART: 'maybe' }, 'BACKFILL_RESTART must be one of'],
  ])('rejects invalid configuration %j with exit code 1 before creating a runner', async (env, messagePart) => {
    const h = createHarness({ env });

    expect(await runBackfillCommand(h.deps)).toBe(1);
    expect(h.createRunner).not.toHaveBeenCalled();
    expect(h.disconnect).not.toHaveBeenCalled();
    expect(h.stderr.join('')).toContain(messagePart);
  });

  it('handles runner creation, store read, report write, and disconnect errors without unhandled rejections', async () => {
    const failingGet = createHarness({
      getCheckpointError: new Error('sensitive table data'),
    });
    expect(await runBackfillCommand(failingGet.deps)).toBe(1);
    expect(failingGet.stderr.join('')).toBe('Backfill failed: Error\n');
    expect(failingGet.disconnect).toHaveBeenCalledTimes(1);
    expect(failingGet.listeners.size).toBe(0);

    const failingCreate = createHarness({});
    failingCreate.deps.createRunner = vi.fn(() => {
      throw new Error('no pool');
    });
    expect(await runBackfillCommand(failingCreate.deps)).toBe(1);
    expect(failingCreate.stderr.join('')).toBe('Backfill failed: Error\n');

    const failingWrite = createHarness({
      env: { BACKFILL_REPORT_PATH: 'r.json' },
      writeFileError: new Error('disk full'),
    });
    expect(await runBackfillCommand(failingWrite.deps)).toBe(1);
    expect(failingWrite.disconnect).toHaveBeenCalledTimes(1);

    const failingDisconnect = createHarness({ disconnectError: new Error('disconnect failed') });
    expect(await runBackfillCommand(failingDisconnect.deps)).toBe(1);
    expect(failingDisconnect.stderr.join('')).toContain('Backfill failed: Error');
  });
});

function noopListener(): void {}

describe('createBackfillCommandDeps', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('wires real Prisma runner factory, signal listeners, timers, and report file writer', async () => {
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const deps = createBackfillCommandDeps();

    expect(deps.env).toBe(process.env);

    const runner = deps.createRunner('postgresql://seabattle:seabattle@127.0.0.1:59999/no-connect');
    expect(typeof runner.store.runBatchTransaction).toBe('function');
    await runner.disconnect();

    expect(deps.now()).toBeInstanceOf(Date);
    await deps.sleep(1);

    const before = process.listenerCount('SIGINT');
    const listener = noopListener;
    deps.addSignalListener('SIGINT', listener);
    expect(process.listenerCount('SIGINT')).toBe(before + 1);
    deps.removeSignalListener('SIGINT', listener);
    expect(process.listenerCount('SIGINT')).toBe(before);

    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'seabattle-cli-'));
    try {
      const filePath = path.join(tempDir, 'nested', 'report.json');
      await deps.writeReportFile(filePath, '{"ok":true}\n');
      await expect(readFile(filePath, 'utf8')).resolves.toBe('{"ok":true}\n');
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    deps.stdout('out');
    deps.stderr('err');
    expect(stdoutSpy).toHaveBeenCalledWith('out');
    expect(stderrSpy).toHaveBeenCalledWith('err');
  });
});
