import { formatNumber, formatPercent } from '@/shared/i18n';
import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ExtendedStats } from '../../model';

import { ExtendedStatsContent } from './ExtendedStatsContent';

const queryMock = vi.hoisted(() => ({
  data: undefined as ExtendedStats | undefined,
}));

vi.mock('../../api/useExtendedStatsQuery', () => ({
  useExtendedStatsQuery: () => ({ data: queryMock.data }),
}));

const STATS: ExtendedStats = {
  matches: 18,
  wins: 11,
  losses: 7,
  winRate: 11 / 18,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 5 },
  matchesByDay: [
    { date: '2026-12-15', count: 4 },
    { date: '2026-12-16', count: 6 },
    { date: '2026-12-17', count: 8 },
  ],
  shipsSunk: { '1': 24, '2': 18, '3': 7, '4': 3 },
  previousPeriod: null,
};

const renderContent = (locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <ExtendedStatsContent />
    </I18nTestProvider>,
  );

describe('ExtendedStatsContent', () => {
  beforeEach(() => {
    queryMock.data = undefined;
  });

  it('composes KPI block and dashboard panels inside a labeled region', () => {
    const { container } = renderContent();

    const region = screen.getByRole('region', { name: 'Расширенная статистика' });
    expect(container.querySelector('.extended-stats-kpi')).not.toBeNull();
    expect(within(region).getByText('Всего матчей')).toBeTruthy();
    expect(container.querySelectorAll('.stat-card__delta')).toHaveLength(0);
  });

  it('passes real query aggregates from useExtendedStatsQuery into KPI cards', () => {
    queryMock.data = STATS;
    const { container } = renderContent();

    const values = Array.from(container.querySelectorAll('.extended-stats-kpi .stat-card__value')).map(
      (node) => node.textContent,
    );
    expect(values).toEqual([formatNumber(18, 'ru'), formatNumber(11, 'ru'), '5', formatPercent(0.6, 'ru')]);

    const bars = container.querySelectorAll('.ui-bar-chart__bar');
    expect(bars).toHaveLength(3);
    expect(Array.from(bars).map((bar) => (bar as HTMLElement).style.height)).toEqual(['50%', '75%', '100%']);

    expect(container.querySelector('.ui-win-rate-ring__big')?.textContent).toBe(formatPercent(11 / 18, 'ru'));
    const legendTexts = Array.from(container.querySelectorAll('.ui-win-rate-ring__legend-item')).map(
      (node) => node.textContent,
    );
    expect(legendTexts).toEqual(['Победы — 11', 'Поражения — 7']);

    const progressBars = screen.getAllByRole('progressbar');
    expect(progressBars).toHaveLength(4);
    expect(progressBars[0].getAttribute('aria-valuenow')).toBe('24');
    expect(progressBars[1].getAttribute('aria-valuenow')).toBe('18');
  });

  it('renders daily matches and ratio panels with accessible chart placeholders and no draws', () => {
    const { container } = renderContent();

    expect(screen.getByRole('heading', { name: 'Матчи по дням' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Соотношение' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Матчи по дням' })).toBeTruthy();

    const ringValue = container.querySelector('.ui-win-rate-ring__big');
    expect(ringValue?.textContent).toBe('—');
    expect(screen.queryByText('128')).toBeNull();
    expect(screen.queryByText('57.8%')).toBeNull();
    expect(screen.queryByText(/Ничьи/)).toBeNull();
    expect(screen.queryByRole('button', { name: '7 дней' })).toBeNull();
    expect(screen.queryByRole('button', { name: '30 дней' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Неделя|Месяц|Сезон/ })).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getAllByText('За всё время')).toHaveLength(2);
  });

  it('renders ship size breakdown rows without fabricated zero values', () => {
    renderContent();

    expect(screen.getByRole('heading', { name: 'Распределение потопленных кораблей' })).toBeTruthy();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);

    const expectedLabels = ['1-палубный', '2-палубный', '3-палубный', '4-палубный'];
    items.forEach((item, index) => {
      expect(within(item).getByText(expectedLabels[index])).toBeTruthy();
      expect(within(item).getByText('—')).toBeTruthy();
    });

    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
  });

  it('renders localized English labels', async () => {
    renderContent('en');

    expect(await screen.findByRole('region', { name: 'Extended statistics' })).toBeTruthy();
    expect(screen.getByText('Total matches')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Matches by day' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sunk ships breakdown' })).toBeTruthy();
    expect(screen.getAllByText('All time')).toHaveLength(2);
  });
});
