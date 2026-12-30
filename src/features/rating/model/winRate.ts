import type { Locale } from '@/shared/i18n';

import { formatPercent } from '@/shared/i18n';

export function getRatingWinRate(wins: number, matchesPlayed: number): number | null {
  if (!Number.isFinite(wins) || wins < 0 || !Number.isFinite(matchesPlayed) || matchesPlayed <= 0) {
    return null;
  }

  return wins / matchesPlayed;
}

export function formatRatingWinRate(wins: number, matchesPlayed: number, locale: Locale): string {
  const winRate = getRatingWinRate(wins, matchesPlayed);

  return winRate === null ? '—' : formatPercent(winRate, locale);
}
