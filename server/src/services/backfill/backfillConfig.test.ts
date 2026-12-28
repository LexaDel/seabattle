import { describe, expect, it } from 'vitest';

import {
  MAX_BACKFILL_BATCH_SIZE,
  MAX_BACKFILL_MAX_RETRIES,
  MAX_BACKFILL_RETRY_DELAY_MS,
  validateBackfillBatchSize,
  validateBackfillMaxRetries,
  validateBackfillRetryDelayMs,
  validatePositiveInteger,
} from './backfillConfig.js';

describe('backfillConfig', () => {
  it('validates batch size boundaries', () => {
    expect(validateBackfillBatchSize(1)).toBe(1);
    expect(validateBackfillBatchSize(MAX_BACKFILL_BATCH_SIZE)).toBe(MAX_BACKFILL_BATCH_SIZE);

    for (const value of [0, -1, 1.5, Number.NaN, MAX_BACKFILL_BATCH_SIZE + 1]) {
      expect(() => validateBackfillBatchSize(value)).toThrow(RangeError);
    }
  });

  it('validates retry limits', () => {
    expect(validateBackfillMaxRetries(0)).toBe(0);
    expect(validateBackfillMaxRetries(MAX_BACKFILL_MAX_RETRIES)).toBe(MAX_BACKFILL_MAX_RETRIES);
    expect(validateBackfillRetryDelayMs(0)).toBe(0);
    expect(validateBackfillRetryDelayMs(MAX_BACKFILL_RETRY_DELAY_MS)).toBe(MAX_BACKFILL_RETRY_DELAY_MS);

    for (const value of [-1, 1.5, Number.NaN]) {
      expect(() => validateBackfillMaxRetries(value)).toThrow(RangeError);
      expect(() => validateBackfillRetryDelayMs(value)).toThrow(RangeError);
    }

    expect(() => validateBackfillMaxRetries(MAX_BACKFILL_MAX_RETRIES + 1)).toThrow(RangeError);
    expect(() => validateBackfillRetryDelayMs(MAX_BACKFILL_RETRY_DELAY_MS + 1)).toThrow(RangeError);
  });

  it('validates positive integers', () => {
    expect(validatePositiveInteger(1, 'limit')).toBe(1);
    expect(validatePositiveInteger(42, 'limit')).toBe(42);

    for (const value of [0, -5, 2.5, Number.NaN]) {
      expect(() => validatePositiveInteger(value, 'limit')).toThrow('limit must be a positive integer');
    }
  });
});
