import { formatNumber, formatPercent } from '@/shared/i18n';
import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ExtendedStats } from '../../model';

import { ExtendedStatsKpi } from './ExtendedStatsKpi';

const STATS: ExtendedStats = {
  matches: 1234,
  wins: 567,
  losses: 667,
  winRate: 567 / 1234,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 2 },
  bestStreak: { result: 'loss', length: 4 },
  matchesByDay: [],
  shipsSunk: null,
  previousPeriod: null,
};

const renderKpi = (stats?: ExtendedStats, locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <ExtendedStatsKpi stats={stats} />
    </I18nTestProvider>,
  );

describe('ExtendedStatsKpi', () => {
  it('renders placeholders without deltas when stats are undefined', () => {
    const { container } = renderKpi();

    const kpiValues = container.querySelectorAll('.stat-card__value');
    expect(kpiValues).toHaveLength(4);
    for (const value of kpiValues) {
      expect(value.textContent).toBe('—');
    }
    expect(container.querySelectorAll('.stat-card__delta')).toHaveLength(0);
  });

  it('connects cards to real ExtendedStats aggregates', () => {
    const { container } = renderKpi(STATS);

    const values = Array.from(container.querySelectorAll('.stat-card__value')).map((node) => node.textContent);
    expect(values).toEqual([formatNumber(1234, 'ru'), formatNumber(567, 'ru'), '4', formatPercent(0.6, 'ru')]);
    expect(screen.queryByText('128')).toBeNull();
    expect(screen.queryByText('57.8%')).toBeNull();
    expect(container.querySelectorAll('.stat-card__delta')).toHaveLength(0);
  });

  it('renders zero accuracy as 0 percent and null streak/accuracy as dashes', async () => {
    const zeroAccuracy = { ...STATS, avgAccuracy: 0 };
    const { container, rerender } = renderKpi(zeroAccuracy, 'en');
    await screen.findByText('Average accuracy');
    const values = Array.from(container.querySelectorAll('.stat-card__value')).map((node) => node.textContent);
    expect(values[3]).toBe('0%');

    rerender(
      <I18nTestProvider locale="en">
        <ExtendedStatsKpi stats={{ ...STATS, bestStreak: null, avgAccuracy: null }} />
      </I18nTestProvider>,
    );
    const nullValues = Array.from(container.querySelectorAll('.stat-card__value')).map((node) => node.textContent);
    expect(nullValues).toEqual(['1,234', '567', '—', '—']);
  });

  it('renders localized English KPI labels', async () => {
    renderKpi(STATS, 'en');

    expect(await screen.findByText('Total matches')).toBeTruthy();
    expect(screen.getByText('Wins')).toBeTruthy();
    expect(screen.getByText('Best streak')).toBeTruthy();
    expect(screen.getByText('Average accuracy')).toBeTruthy();
  });
});
