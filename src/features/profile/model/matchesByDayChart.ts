import type { Locale } from '@/shared/i18n';

import { formatDate } from '@/shared/i18n';

import type { ExtendedStats } from './types';

export interface MatchesByDayChartDataItem {
  label: string;
  tickLabel: string;
  value: number;
  dateText: string;
}

const MAX_VISIBLE_TICKS = 5;

export function getMatchesByDayChartItems(
  days: ExtendedStats['matchesByDay'],
  locale: Locale,
): MatchesByDayChartDataItem[] {
  const tickStep = Math.max(1, Math.ceil(days.length / MAX_VISIBLE_TICKS));

  return days.map((day, index) => {
    const utcDate = new Date(`${day.date}T00:00:00.000Z`);
    const label = formatDate(utcDate, locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const tickLabel =
      index % tickStep === 0 ? formatDate(utcDate, locale, { day: '2-digit', month: '2-digit', timeZone: 'UTC' }) : '';
    const dateText = formatDate(utcDate, locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });

    return {
      label,
      tickLabel,
      value: Number.isFinite(day.count) && day.count > 0 ? day.count : 0,
      dateText,
    };
  });
}
