import { describe, expect, it } from 'vitest';

import { formatCliError } from './formatCliError.js';
import { parseBatchSizeEnv } from './parseBatchSizeEnv.js';
import { parseBooleanEnv } from './parseBooleanEnv.js';
import { parseIntegerEnv } from './parseIntegerEnv.js';
import { parseOptionalPositiveIntegerEnv } from './parseOptionalPositiveIntegerEnv.js';

describe('CLI env parsers', () => {
  it('parses strict integers with fallback and whitespace trimming', () => {
    expect(parseIntegerEnv(undefined, 7, 'X')).toBe(7);
    expect(parseIntegerEnv('   ', 7, 'X')).toBe(7);
    expect(parseIntegerEnv(' -12 ', 7, 'X')).toBe(-12);

    for (const value of ['1.5', '10abc', 'abc']) {
      expect(() => parseIntegerEnv(value, 1, 'MY_ENV')).toThrowError(new RangeError('MY_ENV must be an integer'));
    }
  });

  it('parses bounded batch sizes and normalizes errors to the field name', () => {
    expect(parseBatchSizeEnv(undefined, 500, 'AUDIT_BATCH_SIZE')).toBe(500);
    expect(parseBatchSizeEnv('', 500, 'AUDIT_BATCH_SIZE')).toBe(500);
    expect(parseBatchSizeEnv(' 1000 ', 500, 'AUDIT_BATCH_SIZE')).toBe(1000);
    expect(parseBatchSizeEnv('10000', 500, 'AUDIT_BATCH_SIZE')).toBe(10_000);

    for (const value of ['0', '-1', '10001', '1.5', '12x', Number.NaN.toString()]) {
      expect(() => parseBatchSizeEnv(value, 500, 'AUDIT_BATCH_SIZE')).toThrowError(
        'AUDIT_BATCH_SIZE must be an integer between 1 and 10000',
      );
    }
  });

  it('parses booleans with accepted spellings and rejects unknown values', () => {
    expect(parseBooleanEnv(undefined, 'B')).toBe(false);
    expect(parseBooleanEnv('', 'B')).toBe(false);
    expect(parseBooleanEnv('  ', 'B')).toBe(false);

    for (const value of ['1', 'TRUE', ' yes ']) {
      expect(parseBooleanEnv(value, 'B')).toBe(true);
    }

    for (const value of ['0', 'False', ' NO ']) {
      expect(parseBooleanEnv(value, 'B')).toBe(false);
    }

    expect(() => parseBooleanEnv('maybe', 'B')).toThrowError('B must be one of: 1, 0, true, false, yes, no');
  });

  it('parses optional positive integers', () => {
    expect(parseOptionalPositiveIntegerEnv(undefined, 'M')).toBeUndefined();
    expect(parseOptionalPositiveIntegerEnv('  ', 'M')).toBeUndefined();
    expect(parseOptionalPositiveIntegerEnv('3', 'M')).toBe(3);
    expect(() => parseOptionalPositiveIntegerEnv('0', 'M')).toThrow(RangeError);
    expect(() => parseOptionalPositiveIntegerEnv('x', 'M')).toThrow(RangeError);
  });

  it('formats RangeError messages and sanitizes other errors', () => {
    expect(formatCliError(new RangeError('bad config'))).toBe('bad config');
    expect(formatCliError(new Error('secret password detail'))).toBe('Error');
    expect(formatCliError(Object.assign(new Error('x'), { name: 'PgError', code: 'ECONNREFUSED' }))).toBe(
      'PgError (ECONNREFUSED)',
    );
    expect(formatCliError(null)).toBe('Unknown error');
  });
});
