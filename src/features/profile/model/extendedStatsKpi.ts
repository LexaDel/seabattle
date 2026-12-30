import type { Locale } from '@/shared/i18n';

import { formatNumber, formatPercent } from '@/shared/i18n';

import type { ExtendedStats } from './types';

export interface ExtendedStatsKpiValues {
  totalMatches: string;
  wins: string;
  bestStreak: string;
  avgAccuracy: string;
  totalMatchesDelta?: string;
  winsDelta?: string;
  bestStreakDelta?: string;
  avgAccuracyDelta?: string;
}

const formatCountDelta = (current: number, previous: number | null | undefined, locale: Locale): string | undefined => {
  if (previous === null || previous === undefined || !Number.isFinite(previous) || !Number.isFinite(current)) {
    return undefined;
  }

  return new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' }).format(current - previous);
};

const formatRatioDelta = (
  current: number | null,
  previous: number | null | undefined,
  locale: Locale,
): string | undefined => {
  if (current === null || previous === null || previous === undefined) {
    return undefined;
  }

  if (!Number.isFinite(current) || !Number.isFinite(previous)) {
    return undefined;
  }

  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero',
  }).format(current - previous);
};

export function getExtendedStatsKpiValues(stats: ExtendedStats | undefined, locale: Locale): ExtendedStatsKpiValues {
  if (stats === undefined) {
    return {
      totalMatches: '—',
      wins: '—',
      bestStreak: '—',
      avgAccuracy: '—',
      totalMatchesDelta: undefined,
      winsDelta: undefined,
      bestStreakDelta: undefined,
      avgAccuracyDelta: undefined,
    };
  }

  const prev = stats.previousPeriod;
  const streakLength = stats.bestStreak?.length;
  const safeStreakLength =
    stats.matches > 0 && streakLength !== undefined && Number.isFinite(streakLength) ? streakLength : null;
  const rawAccuracy = stats.avgAccuracy;
  const safeAccuracy = rawAccuracy !== null && Number.isFinite(rawAccuracy) ? rawAccuracy : null;

  return {
    totalMatches: formatNumber(stats.matches, locale),
    wins: formatNumber(stats.wins, locale),
    bestStreak: safeStreakLength === null ? '—' : formatNumber(safeStreakLength, locale),
    avgAccuracy: safeAccuracy === null ? '—' : formatPercent(safeAccuracy, locale),
    totalMatchesDelta: formatCountDelta(stats.matches, prev?.matches, locale),
    winsDelta: formatCountDelta(stats.wins, prev?.wins, locale),
    bestStreakDelta:
      safeStreakLength === null ? undefined : formatCountDelta(safeStreakLength, prev?.bestStreak?.length, locale),
    avgAccuracyDelta: formatRatioDelta(safeAccuracy, prev?.avgAccuracy, locale),
  };
}
