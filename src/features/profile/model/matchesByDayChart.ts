import type { Locale } from '@/shared/i18n';
import type { BarChartItem } from '@/shared/ui';

import { formatDate, formatNumber } from '@/shared/i18n';

import type { ExtendedStats } from './types';

const MAX_VISIBLE_TICKS = 5;

export function getMatchesByDayChartItems(days: ExtendedStats['matchesByDay'], locale: Locale): BarChartItem[] {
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
    const fullDate = formatDate(utcDate, locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });

    return {
      label,
      tickLabel,
      value: day.count,
      title: `${fullDate}: ${formatNumber(day.count, locale)}`,
    };
  });
}
