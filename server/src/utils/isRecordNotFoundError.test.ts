import { describe, expect, it } from 'vitest';

import { isRecordNotFoundError } from './isRecordNotFoundError.js';

describe('isRecordNotFoundError', () => {
  it('recognizes Prisma P2025 errors', () => {
    expect(isRecordNotFoundError({ code: 'P2025' })).toBe(true);
    expect(isRecordNotFoundError(Object.assign(new Error('missing'), { code: 'P2025' }))).toBe(true);
  });

  it('rejects other values', () => {
    expect(isRecordNotFoundError({ code: 'P2002' })).toBe(false);
    expect(isRecordNotFoundError(null)).toBe(false);
    expect(isRecordNotFoundError('P2025')).toBe(false);
  });
});
