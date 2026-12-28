import type { BackfillCommandDeps, BackfillCommandRunner, CliSignal } from './model.js';

import { runBackfill } from '../services/backfill/index.js';
import {
  DEFAULT_BACKFILL_BATCH_SIZE,
  DEFAULT_BACKFILL_JOB_NAME,
  DEFAULT_BACKFILL_MAX_RETRIES,
  DEFAULT_BACKFILL_RETRY_DELAY_MS,
  validateBackfillMaxRetries,
  validateBackfillRetryDelayMs,
} from '../services/backfill/index.js';
import { formatCliError } from './formatCliError.js';
import { parseBatchSizeEnv } from './parseBatchSizeEnv.js';
import { parseBooleanEnv } from './parseBooleanEnv.js';
import { parseIntegerEnv } from './parseIntegerEnv.js';
import { parseOptionalPositiveIntegerEnv } from './parseOptionalPositiveIntegerEnv.js';

export async function runBackfillCommand(deps: BackfillCommandDeps): Promise<number> {
  try {
    const { env } = deps;
    const databaseUrl = env.DATABASE_URL ?? 'postgresql://seabattle:seabattle@localhost:5432/seabattle';
    const jobName = env.BACKFILL_JOB_NAME?.trim() || DEFAULT_BACKFILL_JOB_NAME;
    const batchSize = parseBatchSizeEnv(env.BACKFILL_BATCH_SIZE, DEFAULT_BACKFILL_BATCH_SIZE, 'BACKFILL_BATCH_SIZE');
    const maxRetries = validateBackfillMaxRetries(
      parseIntegerEnv(env.BACKFILL_MAX_RETRIES, DEFAULT_BACKFILL_MAX_RETRIES, 'BACKFILL_MAX_RETRIES'),
    );
    const retryDelayMs = validateBackfillRetryDelayMs(
      parseIntegerEnv(env.BACKFILL_RETRY_DELAY_MS, DEFAULT_BACKFILL_RETRY_DELAY_MS, 'BACKFILL_RETRY_DELAY_MS'),
    );
    const maxBatches = parseOptionalPositiveIntegerEnv(env.BACKFILL_MAX_BATCHES, 'BACKFILL_MAX_BATCHES');
    const restart = parseBooleanEnv(env.BACKFILL_RESTART, 'BACKFILL_RESTART');
    const reportPath = env.BACKFILL_REPORT_PATH?.trim() || null;
    const runner: BackfillCommandRunner = deps.createRunner(databaseUrl);

    try {
      const registeredSignals: Array<{ signal: CliSignal; listener: () => void }> = [];
      let stopRequested = false;

      const requestStop = (): void => {
        stopRequested = true;
        deps.stderr('[backfill] stop requested; finishing current batch before exit\n');
      };

      try {
        for (const signal of ['SIGINT', 'SIGTERM'] as const) {
          deps.addSignalListener(signal, requestStop);
          registeredSignals.push({ signal, listener: requestStop });
        }

        const report = await runBackfill(runner.store, {
          jobName,
          batchSize,
          maxRetries,
          retryDelayMs,
          maxBatches,
          restart,
          now: deps.now,
          sleep: deps.sleep,
          shouldStop: () => stopRequested,
          onBatch: (batch) => {
            deps.stderr(
              `[backfill] batch=${batch.batchNumber} games=${batch.games} processed=${batch.processed} skipped=${batch.skipped} conflicts=${batch.conflicts} durationMs=${batch.durationMs}\n`,
            );
          },
        });

        const content = `${JSON.stringify(report, null, 2)}\n`;

        if (reportPath) {
          await deps.writeReportFile(reportPath, content);
        }

        deps.stdout(content);

        return report.status === 'FAILED' ? 1 : 0;
      } finally {
        for (const entry of registeredSignals) {
          deps.removeSignalListener(entry.signal, entry.listener);
        }
      }
    } finally {
      await runner.disconnect();
    }
  } catch (error) {
    deps.stderr(`Backfill failed: ${formatCliError(error)}\n`);
    return 1;
  }
}
