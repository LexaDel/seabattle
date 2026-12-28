import { describe, expect, it } from 'vitest';

import { isUniqueConstraintError } from './isUniqueConstraintError.js';

describe('isUniqueConstraintError', () => {
  it('recognizes Prisma P2002 errors', () => {
    expect(isUniqueConstraintError({ code: 'P2002' })).toBe(true);
    expect(isUniqueConstraintError(Object.assign(new Error('duplicate'), { code: 'P2002' }))).toBe(true);
  });

  it('rejects other values', () => {
    expect(isUniqueConstraintError({ code: 'P2025' })).toBe(false);
    expect(isUniqueConstraintError(null)).toBe(false);
    expect(isUniqueConstraintError('P2002')).toBe(false);
  });
});
