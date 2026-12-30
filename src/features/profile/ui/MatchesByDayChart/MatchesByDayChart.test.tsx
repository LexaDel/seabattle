import { I18nTestProvider } from '@/test/authTestUtils';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MatchesByDayChart } from './MatchesByDayChart';

const DAYS = [
  { date: '2026-12-15', count: 4 },
  { date: '2026-12-16', count: 6 },
  { date: '2026-12-17', count: 8 },
];

const renderChart = (days?: typeof DAYS, locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <MatchesByDayChart days={days} />
    </I18nTestProvider>,
  );

const getBarHeights = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ui-bar-chart__bar')).map((bar) => (bar as HTMLElement).style.height);

describe('MatchesByDayChart', () => {
  it('renders real daily match bars scaled to the maximum day count', () => {
    const { container } = renderChart(DAYS);

    expect(screen.getByRole('heading', { name: 'Матчи по дням' })).toBeTruthy();
    expect(screen.getByText('За всё время')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Матчи по дням' })).toBeTruthy();
    expect(container.querySelectorAll('.ui-bar-chart__label')).toHaveLength(3);
    expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(3);
    expect(getBarHeights(container)).toEqual(['50%', '75%', '100%']);
  });

  it('renders explicit two-line tooltip with date and labeled match count plus button aria-label', () => {
    const { container } = renderChart(DAYS);

    const labels = Array.from(container.querySelectorAll('.ui-bar-chart__label')).map((node) => node.textContent);
    expect(labels).toEqual(['15.12', '16.12', '17.12']);

    const dateNodes = container.querySelectorAll('.matches-by-day-chart__tooltip-date');
    const countNodes = container.querySelectorAll('.matches-by-day-chart__tooltip-count');
    expect(dateNodes).toHaveLength(3);
    expect(countNodes).toHaveLength(3);
    expect(dateNodes[0].textContent).toContain('15');
    expect(dateNodes[0].textContent).toContain('2026');
    expect(countNodes[0].textContent).toBe('Матчи: 4');
    expect(countNodes[2].textContent).toBe('Матчи: 8');

    const bars = container.querySelectorAll('button.ui-bar-chart__bar');
    expect(bars[0].getAttribute('aria-label')).toContain('Матчи: 4');
    expect(bars[0].getAttribute('aria-label')).toContain('15');
  });

  it('supports keyboard navigation with accessible tooltip content on focus', () => {
    const { container } = renderChart(DAYS);
    const bars = container.querySelectorAll('button.ui-bar-chart__bar');
    fireEvent.focusIn(bars[0]);

    const group = screen.getByRole('group', { name: 'Матчи по дням' });
    expect(container.querySelectorAll('.ui-bar-chart__bar-wrap--tooltip-visible')).toHaveLength(1);

    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(bars[1]);
    expect(
      container.querySelector('.ui-bar-chart__bar-wrap--tooltip-visible .matches-by-day-chart__tooltip-count')
        ?.textContent,
    ).toBe('Матчи: 6');

    fireEvent.keyDown(group, { key: 'Escape' });
    expect(container.querySelectorAll('.ui-bar-chart__bar-wrap--tooltip-visible')).toHaveLength(0);
  });

  it('renders every bar for 30 days with only 5 compact axis ticks', () => {
    const manyDays = Array.from({ length: 30 }, (_, index) => ({
      date: `2026-11-${String(index + 1).padStart(2, '0')}`,
      count: index + 1,
    }));
    const { container } = renderChart(manyDays);

    expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(30);
    const ticks = Array.from(container.querySelectorAll('.ui-bar-chart__label')).map((node) => node.textContent);
    expect(ticks).toHaveLength(5);
    expect(ticks.every((tick) => tick?.length === 5)).toBe(true);
  });

  it('exposes full date and labeled count via screen-reader table for every day', () => {
    renderChart(DAYS);

    const table = screen.getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(4);
    expect(within(table).getAllByText(/^Матчи: /)).toHaveLength(3);
  });

  it('renders placeholder chart without crash while days are undefined', () => {
    const { container } = renderChart(undefined);

    expect(screen.getByRole('group', { name: 'Матчи по дням' })).toBeTruthy();
    expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(0);
    expect(getBarHeights(container)).toEqual([]);
  });

  it('renders explicit localized empty message instead of empty grid when days array is empty', () => {
    const { container } = renderChart([]);

    expect(screen.getByText('Сыгранных матчей пока нет.')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Матчи по дням' })).toBeNull();
    expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(0);
    expect(getBarHeights(container)).toEqual([]);
  });

  it('renders localized English empty message for empty days array', async () => {
    renderChart([], 'en');

    expect(await screen.findByText('No matches played yet.')).toBeTruthy();
  });

  it('renders localized English chart label and tooltip count label', async () => {
    renderChart(DAYS, 'en');

    expect(await screen.findByRole('group', { name: 'Matches by day' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Matches by day' })).toBeTruthy();
    expect(document.querySelector('.matches-by-day-chart__tooltip-count')?.textContent).toBe('Matches: 4');
  });
});
