import { formatPercent } from '@/shared/i18n';
import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ExtendedStats } from '../../model';

import { WinRateRingChart } from './WinRateRingChart';

const STATS: ExtendedStats = {
  matches: 18,
  wins: 11,
  losses: 7,
  winRate: 11 / 18,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 5 },
  matchesByDay: [],
  shipsSunk: null,
  previousPeriod: null,
};

const renderRing = (stats?: ExtendedStats, locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <WinRateRingChart stats={stats} />
    </I18nTestProvider>,
  );

const getLegendTexts = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ui-win-rate-ring__legend-item')).map((node) => node.textContent);

describe('WinRateRingChart', () => {
  it('shows placeholder value and legend labels without fake counts when stats are undefined', () => {
    const { container } = renderRing();

    expect(screen.getByRole('heading', { name: 'Соотношение' })).toBeTruthy();
    expect(container.querySelector('.ui-win-rate-ring__big')?.textContent).toBe('—');
    expect(getLegendTexts(container)).toEqual(['Победы', 'Поражения']);
    expect(screen.queryByText(/Ничьи/)).toBeNull();
  });

  it('connects ring center and legend to real winRate, wins and losses without draws', () => {
    const { container } = renderRing(STATS);

    expect(container.querySelector('.ui-win-rate-ring__big')?.textContent).toBe(formatPercent(11 / 18, 'ru'));
    expect(getLegendTexts(container)).toEqual(['Победы — 11', 'Поражения — 7']);
    expect(container.querySelectorAll('.ui-win-rate-ring__legend-item')).toHaveLength(2);
    expect(screen.queryByText(/Ничьи/)).toBeNull();

    const valueCircle = container.querySelector('.ui-win-rate-ring__value');
    const dashOffset = Number(valueCircle?.getAttribute('stroke-dashoffset'));
    expect(dashOffset).toBeCloseTo(2 * Math.PI * 56 * (1 - 11 / 18), 0);
  });

  it('renders real zero win rate as 0 percent and zero counts in legend', () => {
    const { container } = renderRing({ ...STATS, wins: 0, losses: 4, winRate: 0 });

    expect(container.querySelector('.ui-win-rate-ring__big')?.textContent).toBe(formatPercent(0, 'ru'));
    expect(getLegendTexts(container)).toEqual(['Победы — 0', 'Поражения — 4']);
  });

  it('exposes text alternative table via WinRateRing with clean row headers', () => {
    renderRing(STATS);

    const table = screen.getByRole('table', { hidden: true });
    expect(within(table).getByRole('rowheader', { name: 'Победы' })).toBeTruthy();
    expect(within(table).getByRole('rowheader', { name: 'Поражения' })).toBeTruthy();

    const winsRow = within(table).getByRole('rowheader', { name: 'Победы' }).closest('tr') as HTMLTableRowElement;
    expect(within(winsRow).getByText('11')).toBeTruthy();
  });

  it('renders localized English labels and legend', async () => {
    const { container } = renderRing(STATS, 'en');

    expect(await screen.findByRole('heading', { name: 'Ratio' })).toBeTruthy();
    expect(getLegendTexts(container)).toEqual(['Wins — 11', 'Losses — 7']);
    expect(container.querySelector('.ui-win-rate-ring__big')?.textContent).toBe('61%');
  });
});
