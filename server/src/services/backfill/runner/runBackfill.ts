import type {
  BackfillCheckpointState,
  BackfillRunOptions,
  BackfillRunReport,
  BackfillStore,
  BatchTransactionResult,
} from './model.js';

import {
  DEFAULT_BACKFILL_BATCH_SIZE,
  DEFAULT_BACKFILL_JOB_NAME,
  DEFAULT_BACKFILL_MAX_RETRIES,
  DEFAULT_BACKFILL_RETRY_DELAY_MS,
  validateBackfillBatchSize,
  validateBackfillMaxRetries,
  validateBackfillRetryDelayMs,
  validatePositiveInteger,
} from '../backfillConfig.js';
import { buildRunReport } from './buildRunReport.js';
import { prepareStartCheckpoint } from './prepareStartCheckpoint.js';
import { processBatchTransaction } from './processBatchTransaction.js';
import { sanitizeBackfillError } from './sanitizeBackfillError.js';

export async function runBackfill(store: BackfillStore, options: BackfillRunOptions = {}): Promise<BackfillRunReport> {
  const jobName = options.jobName ?? DEFAULT_BACKFILL_JOB_NAME;
  const batchSize = validateBackfillBatchSize(options.batchSize ?? DEFAULT_BACKFILL_BATCH_SIZE);
  const maxRetries = validateBackfillMaxRetries(options.maxRetries ?? DEFAULT_BACKFILL_MAX_RETRIES);
  const retryDelayMs = validateBackfillRetryDelayMs(options.retryDelayMs ?? DEFAULT_BACKFILL_RETRY_DELAY_MS);
  const maxBatches =
    options.maxBatches === undefined ? undefined : validatePositiveInteger(options.maxBatches, 'maxBatches');
  const restart = options.restart ?? false;
  const now = options.now ?? (() => new Date());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const reportStartedAt = now();
  const existingCheckpoint = await store.getCheckpoint(jobName);
  const batches: BackfillRunReport['batches'] = [];
  const totalReasons: Record<string, number> = {};
  let retries = 0;

  if (existingCheckpoint?.status === 'COMPLETED' && !restart) {
    return buildRunReport({
      jobName,
      status: 'COMPLETED',
      stopped: false,
      checkpoint: existingCheckpoint,
      batches,
      retries,
      reasons: totalReasons,
      startedAt: reportStartedAt,
      generatedAt: now(),
    });
  }

  let checkpoint: BackfillCheckpointState = prepareStartCheckpoint(existingCheckpoint, {
    jobName,
    batchSize,
    restart,
    startedAt: reportStartedAt,
  });

  await store.saveCheckpoint(checkpoint);

  let stopped = false;
  let batchNumber = 0;

  while (checkpoint.status === 'RUNNING') {
    if (options.shouldStop?.() || (maxBatches !== undefined && batchNumber >= maxBatches)) {
      stopped = true;
      checkpoint = { ...checkpoint, status: 'IDLE', finishedAt: null, lastError: null };
      await store.saveCheckpoint(checkpoint);
      break;
    }

    const baseCheckpoint = checkpoint;
    const batchStartedAt = now();
    let attempt = 0;
    let outcome: BatchTransactionResult | null = null;

    for (;;) {
      try {
        outcome = await store.runBatchTransaction((tx) =>
          processBatchTransaction(tx, {
            baseCheckpoint,
            batchNumber: batchNumber + 1,
            batchSize,
            batchStartedAt,
            now,
          }),
        );
        break;
      } catch (error) {
        if (attempt >= maxRetries) {
          checkpoint = {
            ...baseCheckpoint,
            status: 'FAILED',
            finishedAt: null,
            lastError: sanitizeBackfillError(error),
          };

          await persistFailureCheckpoint(store, checkpoint);

          return buildRunReport({
            jobName,
            status: 'FAILED',
            stopped: false,
            checkpoint,
            batches,
            retries,
            reasons: totalReasons,
            startedAt: reportStartedAt,
            generatedAt: now(),
          });
        }

        attempt += 1;
        retries += 1;
        await sleep(retryDelayMs * attempt);
      }
    }

    checkpoint = outcome.checkpoint;
    mergeReasons(totalReasons, outcome.reasons);

    if (outcome.empty) {
      break;
    }

    batchNumber += 1;
    batches.push(outcome.batch);
    options.onBatch?.(outcome.batch);
  }

  return buildRunReport({
    jobName,
    status: checkpoint.status,
    stopped,
    checkpoint,
    batches,
    retries,
    reasons: totalReasons,
    startedAt: reportStartedAt,
    generatedAt: now(),
  });
}

async function persistFailureCheckpoint(store: BackfillStore, checkpoint: BackfillCheckpointState): Promise<void> {
  try {
    await store.saveCheckpoint(checkpoint);
  } catch {
    // The original failure is more important than a secondary checkpoint write failure.
  }
}

function mergeReasons(target: Record<string, number>, source: Record<string, number>): void {
  for (const [reason, count] of Object.entries(source)) {
    target[reason] = (target[reason] ?? 0) + count;
  }
}
