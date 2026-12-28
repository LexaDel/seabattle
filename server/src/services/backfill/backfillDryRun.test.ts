import { describe, expect, it, vi } from 'vitest';

import type { LegacyGameRecord } from '../analytics/gameAudit/index.js';
import type { LegacyGameBatchSource } from './index.js';

import { runBackfillDryRun } from './index.js';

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

describe('runBackfillDryRun', () => {
  it('reads all batches with a stable PK cursor and reports totals without writes', async () => {
    const batches = [
      [game('g1'), game('g2')],
      [game('g3'), game('g4', { status: 'PENDING' })],
      [game('g5', { winnerId: null })],
    ];
    const readBatch = vi.fn<LegacyGameBatchSource['readBatch']>(async (_cursor, _limit) => batches.shift() ?? []);

    const report = await runBackfillDryRun({ readBatch }, { batchSize: 2, now });

    expect(readBatch.mock.calls).toEqual([
      [null, 2],
      ['g2', 2],
      ['g4', 2],
    ]);
    expect(report).toMatchObject({
      generatedAt: now.toISOString(),
      readOnly: true,
      batchSize: 2,
      batchesProcessed: 3,
      estimatedBatches: 3,
      totals: {
        games: 5,
        byStatus: { PENDING: 1, IN_PROGRESS: 0, FINISHED: 4, FORFEITED: 0 },
      },
      classification: {
        eligible: 3,
        skipUnfinished: 1,
        skipIncomplete: 1,
        conflict: 0,
      },
      reasonsByCategory: {
        'skip-unfinished': { status_pending: 1 },
        'skip-incomplete': { missing_winner: 1 },
      },
    });
  });

  it('performs one extra empty read when the last batch is exactly full', async () => {
    const readBatch = vi.fn<LegacyGameBatchSource['readBatch']>(async (cursor) =>
      cursor === null ? [game('g1'), game('g2')] : [],
    );

    const report = await runBackfillDryRun({ readBatch }, { batchSize: 2, now });

    expect(readBatch.mock.calls).toEqual([
      [null, 2],
      ['g2', 2],
    ]);
    expect(report.batchesProcessed).toBe(1);
    expect(report.estimatedBatches).toBe(1);
    expect(report.totals.games).toBe(2);
  });

  it('handles an empty database and report options', async () => {
    const readBatch = vi.fn<LegacyGameBatchSource['readBatch']>(async () => []);

    const report = await runBackfillDryRun({ readBatch }, { now, maxExamplesPerCategory: 0 });

    expect(readBatch).toHaveBeenCalledTimes(1);
    expect(readBatch).toHaveBeenCalledWith(null, 1000);
    expect(report).toMatchObject({
      batchSize: 1000,
      batchesProcessed: 0,
      estimatedBatches: 0,
      totals: { games: 0 },
      examples: [],
      timeDistribution: { byMonth: {} },
    });
  });

  it('works with default options when none are passed', async () => {
    const readBatch = vi.fn<LegacyGameBatchSource['readBatch']>(async () => []);

    const report = await runBackfillDryRun({ readBatch });

    expect(report.readOnly).toBe(true);
    expect(report.totals.games).toBe(0);
    expect(report.batchSize).toBe(1000);
  });

  it('stops before reading when batch size is invalid', async () => {
    const readBatch = vi.fn<LegacyGameBatchSource['readBatch']>(async () => []);

    await expect(runBackfillDryRun({ readBatch }, { batchSize: 0 })).rejects.toThrow(RangeError);
    expect(readBatch).not.toHaveBeenCalled();
  });
});
