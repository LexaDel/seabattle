import { formatDate, formatNumber } from '@/shared/i18n';
import { describe, expect, it } from 'vitest';

import { getMatchesByDayChartItems } from './matchesByDayChart';

const fullDateOptions = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } as const;
const labelOptions = { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' } as const;

describe('getMatchesByDayChartItems', () => {
  it('returns empty items for empty matchesByDay', () => {
    expect(getMatchesByDayChartItems([], 'ru')).toEqual([]);
  });

  it('shows all short ticks for a small number of days and full labels for table keys', () => {
    const days = [
      { date: '2026-12-15', count: 4 },
      { date: '2026-12-16', count: 6 },
      { date: '2026-12-17', count: 8 },
    ];

    expect(getMatchesByDayChartItems(days, 'ru')).toEqual([
      {
        label: formatDate('2026-12-15T00:00:00.000Z', 'ru', labelOptions),
        tickLabel: '15.12',
        value: 4,
        title: `${formatDate('2026-12-15T00:00:00.000Z', 'ru', fullDateOptions)}: ${formatNumber(4, 'ru')}`,
      },
      {
        label: formatDate('2026-12-16T00:00:00.000Z', 'ru', labelOptions),
        tickLabel: '16.12',
        value: 6,
        title: `${formatDate('2026-12-16T00:00:00.000Z', 'ru', fullDateOptions)}: ${formatNumber(6, 'ru')}`,
      },
      {
        label: formatDate('2026-12-17T00:00:00.000Z', 'ru', labelOptions),
        tickLabel: '17.12',
        value: 8,
        title: `${formatDate('2026-12-17T00:00:00.000Z', 'ru', fullDateOptions)}: ${formatNumber(8, 'ru')}`,
      },
    ]);
  });

  it('thins ticks for many days so labels never overlap while keeping every bar', () => {
    const days = Array.from({ length: 30 }, (_, index) => ({
      date: `2026-11-${String(index + 1).padStart(2, '0')}`,
      count: (index % 7) + 1,
    }));

    const items = getMatchesByDayChartItems(days, 'ru');
    const visibleTicks = items.filter((item) => item.tickLabel !== '');

    expect(items).toHaveLength(30);
    expect(visibleTicks.map((item) => item.tickLabel)).toEqual(['01.11', '07.11', '13.11', '19.11', '25.11']);
    expect(new Set(items.map((item) => item.label)).size).toBe(30);
  });

  it('keeps UTC day boundaries without shifting to previous/next local day', () => {
    const items = getMatchesByDayChartItems(
      [
        { date: '2026-01-01', count: 1 },
        { date: '2026-12-31', count: 2 },
      ],
      'ru',
    );

    expect(items.map((item) => item.label)).toEqual(['01.01.2026', '31.12.2026']);
    expect(items.map((item) => item.tickLabel)).toEqual(['01.01', '31.12']);
  });

  it('produces distinct labels for same month-day in different years so BarChart keys do not collide', () => {
    const items = getMatchesByDayChartItems(
      [
        { date: '2025-02-01', count: 2 },
        { date: '2026-02-01', count: 3 },
      ],
      'en',
    );

    expect(items[0].label).toBe(formatDate('2025-02-01T00:00:00.000Z', 'en', labelOptions));
    expect(items[1].label).toBe(formatDate('2026-02-01T00:00:00.000Z', 'en', labelOptions));
    expect(items[0].label).not.toBe(items[1].label);
    expect(new Set(items.map((item) => item.label)).size).toBe(2);
  });
});
