import { describe, expect, it } from 'vitest';

import { getShipsSunkBreakdown } from './shipsSunkBreakdown';

describe('getShipsSunkBreakdown', () => {
  it.each([null, undefined])('returns null counts and safe max for unavailable data (%s)', (input) => {
    const result = getShipsSunkBreakdown(input);

    expect(result.maxCount).toBe(1);
    expect(result.rows).toHaveLength(4);
    expect(result.rows.map((row) => row.size)).toEqual(['1', '2', '3', '4']);
    expect(result.rows.every((row) => row.count === null)).toBe(true);
    expect(result.rows.map((row) => row.labelKey)).toEqual([
      'game.ships.name1',
      'game.ships.name2',
      'game.ships.name3',
      'game.ships.name4',
    ]);
  });

  it('maps real counts by ship size and computes maxCount from the largest size', () => {
    const result = getShipsSunkBreakdown({ '1': 20, '2': 10, '3': 5, '4': 4 });

    expect(result.maxCount).toBe(20);
    expect(result.rows.map((row) => row.count)).toEqual([20, 10, 5, 4]);
  });

  it('preserves real zero counts while keeping maxCount non-zero for division safety', () => {
    const allZero = getShipsSunkBreakdown({ '1': 0, '2': 0, '3': 0, '4': 0 });
    expect(allZero.maxCount).toBe(1);
    expect(allZero.rows.map((row) => row.count)).toEqual([0, 0, 0, 0]);

    const mixedZero = getShipsSunkBreakdown({ '1': 0, '2': 5, '3': 0, '4': 2 });
    expect(mixedZero.maxCount).toBe(5);
    expect(mixedZero.rows.map((row) => row.count)).toEqual([0, 5, 0, 2]);
  });

  it('sanitizes non-finite and negative counts so max and bar widths stay finite', () => {
    const result = getShipsSunkBreakdown({ '1': Number.NaN, '2': Number.POSITIVE_INFINITY, '3': -4, '4': 6 });

    expect(result.maxCount).toBe(6);
    expect(Number.isFinite(result.maxCount)).toBe(true);
    expect(result.rows.map((row) => row.count)).toEqual([0, 0, 0, 6]);
  });
});
