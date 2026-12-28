import { describe, expect, it } from 'vitest';

import { calculateExpectedScore, calculateRatingDeltas, ELO_K, INITIAL_RATING, isRatingEligible } from './rating.js';

describe('rating', () => {
  it('uses the documented initial rating and K factor', () => {
    expect(INITIAL_RATING).toBe(1000);
    expect(ELO_K).toBe(32);
  });

  it('calculates expected score symmetrically for equal ratings', () => {
    expect(calculateExpectedScore(1000, 1000)).toBe(0.5);
    expect(calculateExpectedScore(1200, 1000) + calculateExpectedScore(1000, 1200)).toBe(1);
  });

  it('awards zero-sum integer deltas rounded to the nearest point', () => {
    expect(calculateRatingDeltas(1000, 1000)).toEqual({ winnerDelta: 16, loserDelta: -16 });
    expect(calculateRatingDeltas(1200, 1000)).toEqual({ winnerDelta: 8, loserDelta: -8 });
    expect(calculateRatingDeltas(1000, 1200)).toEqual({ winnerDelta: 24, loserDelta: -24 });

    const deltas = calculateRatingDeltas(1543, 987);

    expect(deltas.winnerDelta).toBeGreaterThan(0);
    expect(deltas.winnerDelta + deltas.loserDelta).toBe(0);
  });

  it('never produces a zero delta for the winner or loser', () => {
    const heavyFavoriteWin = calculateRatingDeltas(3000, 1000);

    expect(heavyFavoriteWin).toEqual({ winnerDelta: 1, loserDelta: -1 });
  });

  it('checks rating eligibility according to the documented rules', () => {
    const eligible = {
      mode: 'ONLINE',
      status: 'FINISHED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p1',
    };

    expect(isRatingEligible(eligible)).toBe(true);
    expect(isRatingEligible({ ...eligible, status: 'FORFEITED', winnerId: 'p2' })).toBe(true);
    expect(isRatingEligible({ ...eligible, mode: 'LOCAL' })).toBe(false);
    expect(isRatingEligible({ ...eligible, status: 'IN_PROGRESS' })).toBe(false);
    expect(isRatingEligible({ ...eligible, player2Id: null, winnerId: 'p1' })).toBe(false);
    expect(isRatingEligible({ ...eligible, player2Id: 'p1' })).toBe(false);
    expect(isRatingEligible({ ...eligible, winnerId: null })).toBe(false);
    expect(isRatingEligible({ ...eligible, winnerId: 'p3' })).toBe(false);
  });
});
