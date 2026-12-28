import type { BackfillReconciliationReport } from './model.js';
import type { BackfillReconciliationOptions, ReconciliationBatchSource } from './recordModel.js';

import { buildBackfillReconciliationReport } from './buildBackfillReconciliationReport.js';
import { collectBackfillReconciliationSnapshot } from './collectBackfillReconciliationSnapshot.js';

export async function runBackfillReconciliation(
  source: ReconciliationBatchSource,
  options: BackfillReconciliationOptions = {},
): Promise<BackfillReconciliationReport> {
  const snapshot = await collectBackfillReconciliationSnapshot(source, options);

  return buildBackfillReconciliationReport(snapshot);
}
