import type { Locale } from '@/shared/i18n';

import { formatNumber, formatPercent } from '@/shared/i18n';

import type { ExtendedStats } from './types';

export interface ExtendedStatsKpiValues {
  totalMatches: string;
  wins: string;
  bestStreak: string;
  avgAccuracy: string;
}

export function getExtendedStatsKpiValues(stats: ExtendedStats | undefined, locale: Locale): ExtendedStatsKpiValues {
  if (stats === undefined) {
    return {
      totalMatches: '—',
      wins: '—',
      bestStreak: '—',
      avgAccuracy: '—',
    };
  }

  return {
    totalMatches: formatNumber(stats.matches, locale),
    wins: formatNumber(stats.wins, locale),
    bestStreak: stats.bestStreak === null ? '—' : formatNumber(stats.bestStreak.length, locale),
    avgAccuracy: stats.avgAccuracy === null ? '—' : formatPercent(stats.avgAccuracy, locale),
  };
}
