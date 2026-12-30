import { formatNumber, formatPercent } from '@/shared/i18n';
import { describe, expect, it } from 'vitest';

import type { ExtendedStats } from './types';

import { getWinRateRingValues } from './winRateRing';

const STATS: ExtendedStats = {
  matches: 18,
  wins: 11,
  losses: 7,
  winRate: 11 / 18,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 5 },
  matchesByDay: [],
  shipsSunk: null,
  previousPeriod: null,
};

describe('getWinRateRingValues', () => {
  it('returns neutral placeholders while stats are undefined', () => {
    expect(getWinRateRingValues(undefined, 'ru')).toEqual({
      percent: 0,
      valueLabel: '—',
      winsText: null,
      lossesText: null,
    });
  });

  it('maps real winRate ratio to arc percent and formatted label with real wins/losses', () => {
    const result = getWinRateRingValues(STATS, 'ru');

    expect(result.percent).toBeCloseTo((11 / 18) * 100, 5);
    expect(result.valueLabel).toBe(formatPercent(11 / 18, 'ru'));
    expect(result.winsText).toBe(formatNumber(11, 'ru'));
    expect(result.lossesText).toBe(formatNumber(7, 'ru'));
  });

  it('handles null winRate without fabricating zero percent while keeping counter values', () => {
    const legacy: ExtendedStats = {
      ...STATS,
      matches: 0,
      wins: 5,
      losses: 3,
      winRate: null,
    };

    expect(getWinRateRingValues(legacy, 'en')).toEqual({
      percent: 0,
      valueLabel: '—',
      winsText: '5',
      lossesText: '3',
    });
  });

  it('guards zero matches and non-finite winRate against division by zero values', () => {
    const zeroMatchesInconsistent: ExtendedStats = { ...STATS, matches: 0, wins: 0, losses: 0, winRate: 0.5 };
    expect(getWinRateRingValues(zeroMatchesInconsistent, 'en')).toEqual({
      percent: 0,
      valueLabel: '—',
      winsText: '0',
      lossesText: '0',
    });

    const nanWinRate = getWinRateRingValues({ ...STATS, winRate: Number.NaN }, 'en');
    expect(nanWinRate.percent).toBe(0);
    expect(nanWinRate.valueLabel).toBe('—');
    expect(Number.isFinite(nanWinRate.percent)).toBe(true);

    const infiniteWinRate = getWinRateRingValues({ ...STATS, winRate: Number.NEGATIVE_INFINITY }, 'en');
    expect(infiniteWinRate.percent).toBe(0);
    expect(infiniteWinRate.valueLabel).toBe('—');
  });

  it('keeps real zero winRate as zero percent rather than dash', () => {
    const zeroWins: ExtendedStats = { ...STATS, matches: 4, wins: 0, losses: 4, winRate: 0 };

    expect(getWinRateRingValues(zeroWins, 'en')).toEqual({
      percent: 0,
      valueLabel: '0%',
      winsText: '0',
      lossesText: '4',
    });
  });
});
