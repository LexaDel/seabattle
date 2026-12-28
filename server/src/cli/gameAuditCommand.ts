import type { GameAuditCommandDeps } from './model.js';

import { DEFAULT_BACKFILL_BATCH_SIZE, runBackfillDryRun } from '../services/backfill/index.js';
import { formatCliError } from './formatCliError.js';
import { parseBatchSizeEnv } from './parseBatchSizeEnv.js';

export async function runGameAuditCommand(deps: GameAuditCommandDeps): Promise<number> {
  try {
    const { env } = deps;
    const databaseUrl = env.DATABASE_URL ?? 'postgresql://seabattle:seabattle@localhost:5432/seabattle';
    const batchSize = parseBatchSizeEnv(env.AUDIT_BATCH_SIZE, DEFAULT_BACKFILL_BATCH_SIZE, 'AUDIT_BATCH_SIZE');
    const session = await deps.openSession(databaseUrl);

    try {
      const report = await runBackfillDryRun(session.source, { batchSize });

      deps.stdout(`${JSON.stringify(report, null, 2)}\n`);

      return 0;
    } finally {
      await session.close();
    }
  } catch (error) {
    deps.stderr(`Dry-run game audit failed: ${formatCliError(error)}\n`);
    return 1;
  }
}
