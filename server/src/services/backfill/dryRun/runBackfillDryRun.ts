import type { BackfillDryRunOptions, BackfillDryRunReport, LegacyGameBatchSource } from './model.js';

import { createGameAuditAccumulator } from '../../analytics/gameAudit/index.js';
import { DEFAULT_BACKFILL_BATCH_SIZE, validateBackfillBatchSize } from '../backfillConfig.js';
import { forEachBatch } from '../lib/index.js';

export async function runBackfillDryRun(
  source: LegacyGameBatchSource,
  options: BackfillDryRunOptions = {},
): Promise<BackfillDryRunReport> {
  const batchSize = validateBackfillBatchSize(options.batchSize ?? DEFAULT_BACKFILL_BATCH_SIZE);
  const now = options.now ?? new Date();
  const audit = createGameAuditAccumulator(
    now,
    options.maxExamplesPerCategory === undefined ? {} : { maxExamplesPerCategory: options.maxExamplesPerCategory },
  );
  let batchesProcessed = 0;

  await forEachBatch(
    (cursor, limit) => source.readBatch(cursor, limit),
    batchSize,
    (games) => {
      batchesProcessed += 1;

      for (const game of games) {
        audit.add(game);
      }
    },
  );

  const report = audit.toReport({ generatedAt: now });

  return {
    ...report,
    batchSize,
    batchesProcessed,
    estimatedBatches: Math.ceil(report.totals.games / batchSize),
  };
}
