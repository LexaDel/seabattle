import type { Locale } from '@/shared/i18n';

import { formatNumber, formatPercent } from '@/shared/i18n';

import type { ExtendedStats } from './types';

export interface WinRateRingValues {
  percent: number;
  valueLabel: string;
  winsText: string | null;
  lossesText: string | null;
}

export function getWinRateRingValues(stats: ExtendedStats | undefined, locale: Locale): WinRateRingValues {
  if (stats === undefined) {
    return {
      percent: 0,
      valueLabel: '—',
      winsText: null,
      lossesText: null,
    };
  }

  const rawWinRate = stats.winRate;
  const winRate = stats.matches > 0 && rawWinRate !== null && Number.isFinite(rawWinRate) ? rawWinRate : null;

  return {
    percent: winRate === null ? 0 : winRate * 100,
    valueLabel: winRate === null ? '—' : formatPercent(winRate, locale),
    winsText: formatNumber(stats.wins, locale),
    lossesText: formatNumber(stats.losses, locale),
  };
}
