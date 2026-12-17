import { describe, expect, it } from 'vitest';

import { getWinRate } from './winRate';

describe('getWinRate', () => {
  it('calculates the win percentage', () => {
    expect(getWinRate(7, 3)).toBe(70);
    expect(getWinRate(2, 1)).toBe(67);
  });

  it('returns null when there are no games', () => {
    expect(getWinRate(0, 0)).toBeNull();
  });
});
