import { formatNumber, formatPercent } from '@/shared/i18n';
import { I18nTestProvider } from '@/test/authTestUtils';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ExtendedStats } from '../../model';

import { ExtendedStatsContent } from './ExtendedStatsContent';

const queryMock = vi.hoisted(() => ({
  data: undefined as ExtendedStats | undefined,
  error: null as Error | null,
  isLoading: false,
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock('../../api/useExtendedStatsQuery', () => ({
  useExtendedStatsQuery: () => queryMock,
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

const EMPTY_STATS: ExtendedStats = {
  ...STATS,
  matches: 0,
  wins: 0,
  losses: 0,
  winRate: null,
  avgAccuracy: null,
  currentStreak: null,
  bestStreak: null,
  matchesByDay: [],
  shipsSunk: null,
};

const renderContent = (onOpenOnlineLobby?: () => void, locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <ExtendedStatsContent onOpenOnlineLobby={onOpenOnlineLobby} />
    </I18nTestProvider>,
  );

describe('ExtendedStatsContent', () => {
  beforeEach(() => {
    queryMock.data = STATS;
    queryMock.error = null;
    queryMock.isLoading = false;
    queryMock.isFetching = false;
    queryMock.refetch = vi.fn();
  });

  it('composes KPI block and dashboard widgets with real query data when loaded', () => {
    const { container } = renderContent();

    const region = screen.getByRole('region', { name: 'Расширенная статистика' });
    expect(region.getAttribute('aria-busy')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(container.querySelector('.extended-stats-kpi')).not.toBeNull();
    expect(within(region).getByText('Всего матчей')).toBeTruthy();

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

    expect(screen.getByRole('heading', { name: 'Матчи по дням' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Матчи по дням' })).toBeTruthy();
    expect(screen.queryByText(/Ничьи/)).toBeNull();
    expect(screen.getAllByText('За всё время')).toHaveLength(2);
  });

  it('renders visible loading status without dashboard widgets during initial load', () => {
    queryMock.data = undefined;
    queryMock.isLoading = true;
    renderContent();

    expect(screen.getByRole('status').textContent).toBe('Загрузка статистики…');
    expect(screen.queryByText('Всего матчей')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders initial error alert with mapped message and retries via refetch', () => {
    queryMock.data = undefined;
    queryMock.isLoading = false;
    queryMock.error = new Error('Network down');
    renderContent();

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Всего матчей')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(queryMock.refetch).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when query has no data, is not loading and has no error', () => {
    queryMock.data = undefined;
    queryMock.isLoading = false;
    queryMock.error = null;
    const { container } = renderContent();

    expect(container.firstChild).toBeNull();
  });

  it('renders empty state card with CTA invoking onOpenOnlineLobby when matches is zero', () => {
    queryMock.data = EMPTY_STATS;
    const onOpenOnlineLobby = vi.fn();
    const { container, rerender } = renderContent(onOpenOnlineLobby);

    expect(screen.getByText(/Пока нет матчей для расширенной статистики/)).toBeTruthy();
    expect(screen.queryByText('Всего матчей')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Играть онлайн' }));
    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);

    rerender(
      <I18nTestProvider>
        <ExtendedStatsContent />
      </I18nTestProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Играть онлайн' }));
    expect(container.querySelectorAll('.extended-stats-content__empty')).toHaveLength(1);
    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  });

  it('keeps loaded content visible and shows busy status and retry alert on background refetch error', () => {
    queryMock.data = STATS;
    queryMock.isFetching = true;
    queryMock.error = new Error('Background failure');
    renderContent();

    const region = screen.getByRole('region', { name: 'Расширенная статистика' });
    expect(region.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Всего матчей')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(queryMock.refetch).toHaveBeenCalledTimes(1);
  });

  it('renders localized English empty state', async () => {
    queryMock.data = EMPTY_STATS;
    renderContent(vi.fn(), 'en');

    expect(await screen.findByText(/No matches for extended statistics yet/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play online' })).toBeTruthy();
  });
});
