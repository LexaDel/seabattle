import type { ReconcileCommandDeps } from './model.js';

import { DEFAULT_BACKFILL_BATCH_SIZE, runBackfillReconciliation } from '../services/backfill/index.js';
import { formatCliError } from './formatCliError.js';
import { parseBatchSizeEnv } from './parseBatchSizeEnv.js';

export async function runReconcileCommand(deps: ReconcileCommandDeps): Promise<number> {
  try {
    const { env } = deps;
    const databaseUrl = env.DATABASE_URL ?? 'postgresql://seabattle:seabattle@localhost:5432/seabattle';
    const batchSize = parseBatchSizeEnv(
      env.RECONCILE_BATCH_SIZE ?? env.BACKFILL_BATCH_SIZE,
      DEFAULT_BACKFILL_BATCH_SIZE,
      'RECONCILE_BATCH_SIZE',
    );
    const runner = deps.createRunner(databaseUrl);

    try {
      const report = await runBackfillReconciliation(runner.source, { batchSize });

      deps.stdout(`${JSON.stringify(report, null, 2)}\n`);

      return report.ok ? 0 : 1;
    } finally {
      await runner.disconnect();
    }
  } catch (error) {
    deps.stderr(`Backfill reconciliation failed: ${formatCliError(error)}\n`);
    return 2;
  }
}
