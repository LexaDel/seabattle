import { MAX_BACKFILL_BATCH_SIZE, validateBackfillBatchSize } from '../services/backfill/index.js';
import { parseIntegerEnv } from './parseIntegerEnv.js';

export function parseBatchSizeEnv(value: string | undefined, defaultValue: number, name: string): number {
  const message = `${name} must be an integer between 1 and ${MAX_BACKFILL_BATCH_SIZE}`;

  try {
    return validateBackfillBatchSize(parseIntegerEnv(value, defaultValue, name));
  } catch {
    throw new RangeError(message);
  }
}
