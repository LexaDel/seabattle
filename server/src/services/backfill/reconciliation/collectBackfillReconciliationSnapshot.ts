import type { BackfillReconciliationSnapshot } from './model.js';
import type { BackfillReconciliationOptions, ReconciliationBatchSource } from './recordModel.js';

import { DEFAULT_BACKFILL_BATCH_SIZE, validateBackfillBatchSize } from '../backfillConfig.js';
import { forEachBatch } from '../lib/index.js';
import { createReconciliationAccumulator } from './createReconciliationAccumulator.js';

export async function collectBackfillReconciliationSnapshot(
  source: ReconciliationBatchSource,
  options: BackfillReconciliationOptions = {},
): Promise<BackfillReconciliationSnapshot> {
  const batchSize = validateBackfillBatchSize(options.batchSize ?? DEFAULT_BACKFILL_BATCH_SIZE);
  const now = options.now ?? new Date();
  const accumulator = createReconciliationAccumulator(now);

  await forEachBatch(
    (cursor, limit) => source.readGamesBatch(cursor, limit),
    batchSize,
    (games) => {
      for (const game of games) {
        accumulator.addGame(game);
      }
    },
  );
  await forEachBatch(
    (cursor, limit) => source.readMatchesBatch(cursor, limit),
    batchSize,
    (matches) => {
      for (const match of matches) {
        accumulator.addMatch(match);
      }
    },
  );
  await forEachBatch(
    (cursor, limit) => source.readUsersBatch(cursor, limit),
    batchSize,
    (users) => {
      for (const user of users) {
        accumulator.addUser(user);
      }
    },
  );

  return accumulator.toSnapshot(now);
}
