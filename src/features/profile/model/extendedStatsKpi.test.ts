import { formatNumber, formatPercent } from '@/shared/i18n';
import { describe, expect, it } from 'vitest';

import type { ExtendedStats } from './types';

import { getExtendedStatsKpiValues } from './extendedStatsKpi';

const STATS: ExtendedStats = {
  matches: 1234,
  wins: 567,
  losses: 667,
  winRate: 567 / 1234,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 2 },
  bestStreak: { result: 'win', length: 9 },
  matchesByDay: [{ date: '2026-12-20', count: 3 }],
  shipsSunk: { '1': 10, '2': 8, '3': 4, '4': 1 },
  previousPeriod: null,
};

describe('getExtendedStatsKpiValues', () => {
  it('returns dash placeholders and no deltas when stats are not loaded yet', () => {
    const values = getExtendedStatsKpiValues(undefined, 'ru');

    expect(values.totalMatches).toBe('—');
    expect(values.wins).toBe('—');
    expect(values.bestStreak).toBe('—');
    expect(values.avgAccuracy).toBe('—');
    expect(values.totalMatchesDelta).toBeUndefined();
    expect(values.winsDelta).toBeUndefined();
    expect(values.bestStreakDelta).toBeUndefined();
    expect(values.avgAccuracyDelta).toBeUndefined();
  });

  it('maps real ExtendedStats aggregates to localized KPI strings without deltas for previousPeriod null', () => {
    expect(getExtendedStatsKpiValues(STATS, 'ru')).toEqual({
      totalMatches: formatNumber(1234, 'ru'),
      wins: formatNumber(567, 'ru'),
      bestStreak: '9',
      avgAccuracy: formatPercent(0.6, 'ru'),
      totalMatchesDelta: undefined,
      winsDelta: undefined,
      bestStreakDelta: undefined,
      avgAccuracyDelta: undefined,
    });
    expect(getExtendedStatsKpiValues(STATS, 'en')).toEqual({
      totalMatches: '1,234',
      wins: '567',
      bestStreak: '9',
      avgAccuracy: '60%',
      totalMatchesDelta: undefined,
      winsDelta: undefined,
      bestStreakDelta: undefined,
      avgAccuracyDelta: undefined,
    });
  });

  it('renders null bestStreak and avgAccuracy as dashes instead of zero values', () => {
    const legacyOnly: ExtendedStats = {
      ...STATS,
      matches: 0,
      wins: 7,
      losses: 3,
      winRate: null,
      avgAccuracy: null,
      bestStreak: null,
      currentStreak: null,
      matchesByDay: [],
      shipsSunk: null,
    };

    expect(getExtendedStatsKpiValues(legacyOnly, 'ru')).toEqual({
      totalMatches: '0',
      wins: '7',
      bestStreak: '—',
      avgAccuracy: '—',
      totalMatchesDelta: undefined,
      winsDelta: undefined,
      bestStreakDelta: undefined,
      avgAccuracyDelta: undefined,
    });
  });

  it('keeps real zero accuracy and zero streak as numbers rather than dashes', () => {
    const zeroShotsHit: ExtendedStats = {
      ...STATS,
      bestStreak: { result: 'loss', length: 0 },
      avgAccuracy: 0,
    };

    expect(getExtendedStatsKpiValues(zeroShotsHit, 'en')).toEqual({
      totalMatches: '1,234',
      wins: '567',
      bestStreak: '0',
      avgAccuracy: '0%',
      totalMatchesDelta: undefined,
      winsDelta: undefined,
      bestStreakDelta: undefined,
      avgAccuracyDelta: undefined,
    });
  });

  it('computes signed deltas only when both current and previous values exist', () => {
    const withPrev: ExtendedStats = {
      ...STATS,
      previousPeriod: {
        matches: 1224,
        wins: 562,
        bestStreak: { length: 7 },
        avgAccuracy: 0.55,
      },
    };

    expect(getExtendedStatsKpiValues(withPrev, 'en')).toEqual({
      totalMatches: '1,234',
      wins: '567',
      bestStreak: '9',
      avgAccuracy: '60%',
      totalMatchesDelta: '+10',
      winsDelta: '+5',
      bestStreakDelta: '+2',
      avgAccuracyDelta: '+5%',
    });
  });

  it('formats negative deltas with minus and zero deltas without plus', () => {
    const lower: ExtendedStats = {
      ...STATS,
      previousPeriod: {
        matches: 1244,
        wins: 562,
        bestStreak: { length: 9 },
        avgAccuracy: 0.63,
      },
    };

    const values = getExtendedStatsKpiValues(lower, 'en');
    expect(values.totalMatchesDelta).toBe('-10');
    expect(values.winsDelta).toBe('+5');
    expect(values.bestStreakDelta).toBe('0');
    expect(values.avgAccuracyDelta).toBe('-3%');
  });

  it('hides individual deltas when specific previous or current fields are missing or null', () => {
    const partialPrev: ExtendedStats = {
      ...STATS,
      previousPeriod: { matches: 1200, avgAccuracy: null, bestStreak: null },
    };

    const values = getExtendedStatsKpiValues(partialPrev, 'en');
    expect(values.totalMatchesDelta).toBe('+34');
    expect(values.winsDelta).toBeUndefined();
    expect(values.bestStreakDelta).toBeUndefined();
    expect(values.avgAccuracyDelta).toBeUndefined();

    const nullCurrent = getExtendedStatsKpiValues(
      {
        ...STATS,
        bestStreak: null,
        avgAccuracy: null,
        previousPeriod: { matches: 1, bestStreak: { length: 2 }, avgAccuracy: 0.5 },
      },
      'en',
    );
    expect(nullCurrent.bestStreakDelta).toBeUndefined();
    expect(nullCurrent.avgAccuracyDelta).toBeUndefined();
    expect(nullCurrent.totalMatchesDelta).toBeDefined();
  });

  it('handles zero matches without division by zero and keeps real zero accuracy distinct', () => {
    const zeroMatches: ExtendedStats = {
      ...STATS,
      matches: 0,
      wins: 0,
      losses: 0,
      bestStreak: { result: 'win', length: 4 },
      avgAccuracy: null,
      previousPeriod: null,
    };
    expect(getExtendedStatsKpiValues(zeroMatches, 'en')).toEqual({
      totalMatches: '0',
      wins: '0',
      bestStreak: '—',
      avgAccuracy: '—',
      totalMatchesDelta: undefined,
      winsDelta: undefined,
      bestStreakDelta: undefined,
      avgAccuracyDelta: undefined,
    });

    const nonFiniteAccuracy = getExtendedStatsKpiValues({ ...STATS, avgAccuracy: Number.POSITIVE_INFINITY }, 'en');
    expect(nonFiniteAccuracy.avgAccuracy).toBe('—');
    expect(nonFiniteAccuracy.avgAccuracyDelta).toBeUndefined();

    const zeroAccuracyWithMatches = getExtendedStatsKpiValues({ ...STATS, matches: 3, avgAccuracy: 0 }, 'en');
    expect(zeroAccuracyWithMatches.avgAccuracy).toBe('0%');
  });

  it('ignores non-finite delta operands instead of rendering NaN or Infinity', () => {
    const nanPrev = getExtendedStatsKpiValues(
      {
        ...STATS,
        avgAccuracy: Number.NaN,
        previousPeriod: { matches: Number.NaN, wins: 1, avgAccuracy: Number.NaN },
      },
      'en',
    );

    expect(nanPrev.totalMatchesDelta).toBeUndefined();
    expect(nanPrev.winsDelta).toBe('+566');
    expect(nanPrev.avgAccuracyDelta).toBeUndefined();

    const infPrev = getExtendedStatsKpiValues(
      { ...STATS, previousPeriod: { matches: Number.POSITIVE_INFINITY, avgAccuracy: Number.POSITIVE_INFINITY } },
      'en',
    );
    expect(infPrev.totalMatchesDelta).toBeUndefined();
    expect(infPrev.avgAccuracyDelta).toBeUndefined();
  });
});
