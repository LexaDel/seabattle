export const DEFAULT_BACKFILL_JOB_NAME = 'matches-backfill';
export const DEFAULT_BACKFILL_BATCH_SIZE = 1000;
export const MAX_BACKFILL_BATCH_SIZE = 10_000;
export const DEFAULT_BACKFILL_MAX_RETRIES = 2;
export const MAX_BACKFILL_MAX_RETRIES = 10;
export const DEFAULT_BACKFILL_RETRY_DELAY_MS = 250;
export const MAX_BACKFILL_RETRY_DELAY_MS = 60_000;

export function validateBackfillBatchSize(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_BACKFILL_BATCH_SIZE) {
    throw new RangeError(`batchSize must be an integer between 1 and ${MAX_BACKFILL_BATCH_SIZE}`);
  }

  return value;
}

export function validateBackfillMaxRetries(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > MAX_BACKFILL_MAX_RETRIES) {
    throw new RangeError(`maxRetries must be an integer between 0 and ${MAX_BACKFILL_MAX_RETRIES}`);
  }

  return value;
}

export function validateBackfillRetryDelayMs(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > MAX_BACKFILL_RETRY_DELAY_MS) {
    throw new RangeError(`retryDelayMs must be an integer between 0 and ${MAX_BACKFILL_RETRY_DELAY_MS}`);
  }

  return value;
}

export function validatePositiveInteger(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a positive integer`);
  }

  return value;
}
