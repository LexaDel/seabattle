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
  it('returns dash placeholders when stats are not loaded yet', () => {
    expect(getExtendedStatsKpiValues(undefined, 'ru')).toEqual({
      totalMatches: '—',
      wins: '—',
      bestStreak: '—',
      avgAccuracy: '—',
    });
  });

  it('maps real ExtendedStats aggregates to localized KPI strings', () => {
    expect(getExtendedStatsKpiValues(STATS, 'ru')).toEqual({
      totalMatches: formatNumber(1234, 'ru'),
      wins: formatNumber(567, 'ru'),
      bestStreak: '9',
      avgAccuracy: formatPercent(0.6, 'ru'),
    });
    expect(getExtendedStatsKpiValues(STATS, 'en')).toEqual({
      totalMatches: '1,234',
      wins: '567',
      bestStreak: '9',
      avgAccuracy: '60%',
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
    });
  });
});
