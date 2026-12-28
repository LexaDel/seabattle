import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ReconciliationBatchSource, ReconciliationGameRecord } from '../services/backfill/index.js';
import type { ReconcileCommandDeps } from './model.js';

import { runReconcileCommand } from './reconcileCommand.js';
import { createReconcileCommandDeps } from './reconcileCommandDeps.js';

function emptySource(overrides: Partial<ReconciliationBatchSource> = {}): ReconciliationBatchSource {
  return {
    readGamesBatch: vi.fn(async () => []),
    readMatchesBatch: vi.fn(async () => []),
    readUsersBatch: vi.fn(async () => []),
    ...overrides,
  };
}

function harness(env: Record<string, string | undefined> = {}, source: ReconciliationBatchSource = emptySource()) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const disconnect = vi.fn(async () => {});
  const createRunner = vi.fn((_url: string) => ({ source, disconnect }));
  const deps: ReconcileCommandDeps = {
    env,
    createRunner,
    stdout: (text) => {
      stdout.push(text);
    },
    stderr: (text) => {
      stderr.push(text);
    },
  };

  return { deps, stdout, stderr, disconnect, createRunner, source };
}

describe('runReconcileCommand', () => {
  it('returns 0 and prints read-only JSON when all invariants hold', async () => {
    const h = harness();

    expect(await runReconcileCommand(h.deps)).toBe(0);
    expect(h.createRunner).toHaveBeenCalledWith('postgresql://seabattle:seabattle@localhost:5432/seabattle');
    const report = JSON.parse(h.stdout.join('')) as { ok: boolean; readOnly: boolean };
    expect(report).toMatchObject({ ok: true, readOnly: true });
    expect(h.disconnect).toHaveBeenCalledTimes(1);
  });

  it('returns 1 and still prints JSON when invariants fail', async () => {
    const missingMatchGame: ReconciliationGameRecord = {
      id: 'g1',
      status: 'FINISHED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p1',
      startedAt: new Date('2026-12-01T10:00:00.000Z'),
      finishedAt: new Date('2026-12-01T10:05:00.000Z'),
      hasMatch: false,
    };
    const source = emptySource({
      readGamesBatch: vi.fn(async (cursor) => (cursor === null ? [missingMatchGame] : [])),
    });
    const h = harness({}, source);

    expect(await runReconcileCommand(h.deps)).toBe(1);
    const report = JSON.parse(h.stdout.join('')) as { ok: boolean; invariants: Record<string, boolean> };
    expect(report.ok).toBe(false);
    expect(report.invariants.eligibleGamesBackfilled).toBe(false);
    expect(h.disconnect).toHaveBeenCalledTimes(1);
  });

  it('uses RECONCILE_BATCH_SIZE before BACKFILL_BATCH_SIZE and custom DATABASE_URL', async () => {
    const h1 = harness({
      DATABASE_URL: 'postgresql://custom/db',
      BACKFILL_BATCH_SIZE: '50',
      RECONCILE_BATCH_SIZE: '25',
    });
    await runReconcileCommand(h1.deps);
    expect(h1.createRunner).toHaveBeenCalledWith('postgresql://custom/db');
    expect(h1.source.readGamesBatch).toHaveBeenCalledWith(null, 25);

    const h2 = harness({ BACKFILL_BATCH_SIZE: '50' });
    await runReconcileCommand(h2.deps);
    expect(h2.source.readGamesBatch).toHaveBeenCalledWith(null, 50);
  });

  it('returns 2 on invalid batch configuration or runtime errors and always disconnects an opened runner', async () => {
    for (const env of [
      { RECONCILE_BATCH_SIZE: '0' },
      { BACKFILL_BATCH_SIZE: 'bad' },
      { RECONCILE_BATCH_SIZE: '10001' },
    ]) {
      const h = harness(env);
      expect(await runReconcileCommand(h.deps)).toBe(2);
      expect(h.createRunner).not.toHaveBeenCalled();
      expect(h.stderr.join('')).toContain('RECONCILE_BATCH_SIZE must be an integer between 1 and 10000');
    }

    const failingRunner = harness();
    failingRunner.deps.createRunner = vi.fn(() => {
      throw new Error('pool create failed');
    });
    expect(await runReconcileCommand(failingRunner.deps)).toBe(2);
    expect(failingRunner.stderr.join('')).toBe('Backfill reconciliation failed: Error\n');

    const failingRead = harness(
      {},
      emptySource({
        readGamesBatch: vi.fn(async () => {
          throw new Error('private query detail');
        }),
      }),
    );
    expect(await runReconcileCommand(failingRead.deps)).toBe(2);
    expect(failingRead.disconnect).toHaveBeenCalledTimes(1);
    expect(failingRead.stderr.join('')).toBe('Backfill reconciliation failed: Error\n');

    const failingClose = harness();
    failingClose.disconnect.mockRejectedValueOnce(new Error('close fail'));
    expect(await runReconcileCommand(failingClose.deps)).toBe(2);
  });
});

describe('createReconcileCommandDeps', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates and disconnects a Prisma reconciliation runner without connecting and wires writers', async () => {
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const deps = createReconcileCommandDeps();

    const runner = deps.createRunner('postgresql://seabattle:seabattle@127.0.0.1:59999/no-connect');
    expect(typeof runner.source.readMatchesBatch).toBe('function');
    await runner.disconnect();

    deps.stdout('a');
    deps.stderr('b');
    expect(stdoutSpy).toHaveBeenCalledWith('a');
    expect(stderrSpy).toHaveBeenCalledWith('b');
  });
});
