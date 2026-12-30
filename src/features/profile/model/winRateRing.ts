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

  return {
    percent: stats.winRate === null ? 0 : stats.winRate * 100,
    valueLabel: stats.winRate === null ? '—' : formatPercent(stats.winRate, locale),
    winsText: formatNumber(stats.wins, locale),
    lossesText: formatNumber(stats.losses, locale),
  };
}
