import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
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

    const chart = screen.getByRole('img', { name: 'Матчи по дням' });
    expect(within(chart).getAllByText(/\.12/)).toHaveLength(3);

    expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(3);
    expect(getBarHeights(container)).toEqual(['50%', '75%', '100%']);
  });

  it('renders chart labels and descriptive tooltips from UTC dates and counts', () => {
    const { container } = renderChart(DAYS);

    const labels = Array.from(container.querySelectorAll('.ui-bar-chart__label')).map((node) => node.textContent);
    expect(labels).toEqual(['15.12', '16.12', '17.12']);

    const bars = container.querySelectorAll('.ui-bar-chart__bar');
    expect(bars[0].getAttribute('title')).toContain('2026');
    expect(bars[0].getAttribute('title')).toContain('4');
    expect(bars[2].getAttribute('title')).toContain('8');
  });

  it('renders every bar for 30 days with only 5 non-overlapping compact axis ticks', () => {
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

  it('exposes tabular values via BarChart screen-reader table', () => {
    renderChart(DAYS);

    const table = screen.getByRole('table', { hidden: true });
    const rows = within(table).getAllByRole('row', { hidden: true });
    expect(rows).toHaveLength(4);
  });

  it.each([undefined, []] as Array<typeof DAYS | undefined>)(
    'renders empty chart without crash when days is %s',
    (days) => {
      const { container } = renderChart(days);

      expect(screen.getByRole('img', { name: 'Матчи по дням' })).toBeTruthy();
      expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(0);
      expect(getBarHeights(container)).toEqual([]);
    },
  );

  it('renders localized English chart label', async () => {
    renderChart(DAYS, 'en');

    expect(await screen.findByRole('img', { name: 'Matches by day' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Matches by day' })).toBeTruthy();
  });
});
