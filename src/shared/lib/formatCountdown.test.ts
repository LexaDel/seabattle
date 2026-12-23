import { describe, expect, it } from 'vitest';

import { formatCountdown } from './formatCountdown';

describe('formatCountdown', () => {
  it('formats seconds as mm:ss', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(5)).toBe('00:05');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(600)).toBe('10:00');
  });

  it('clamps negative values to zero', () => {
    expect(formatCountdown(-1)).toBe('00:00');
  });
});
