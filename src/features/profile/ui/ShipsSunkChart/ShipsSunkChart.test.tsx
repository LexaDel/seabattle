import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ExtendedStats } from '../../model';

import { ShipsSunkChart } from './ShipsSunkChart';

const SHIPS: NonNullable<ExtendedStats['shipsSunk']> = { '1': 20, '2': 10, '3': 5, '4': 4 };

const renderChart = (shipsSunk?: ExtendedStats['shipsSunk'], locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <ShipsSunkChart shipsSunk={shipsSunk} />
    </I18nTestProvider>,
  );

describe('ShipsSunkChart', () => {
  it.each([null, undefined])('renders dash placeholders without fake zero bars when shipsSunk is %s', (value) => {
    renderChart(value);

    expect(screen.getByRole('heading', { name: 'Распределение потопленных кораблей' })).toBeTruthy();
    expect(screen.getByText('За всё время')).toBeTruthy();

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(4);
    const labels = ['1-палубный', '2-палубный', '3-палубный', '4-палубный'];
    rows.forEach((row, index) => {
      expect(within(row).getByText(labels[index])).toBeTruthy();
      expect(within(row).getByText('—')).toBeTruthy();
    });

    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
  });

  it('renders real counts, scaled progress bars and accessible value texts for every ship size', () => {
    renderChart(SHIPS);

    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(4);

    const expectedWidths = ['100%', '50%', '25%', '20%'];
    const labels = ['1-палубный', '2-палубный', '3-палубный', '4-палубный'];
    const values = ['20', '10', '5', '4'];
    bars.forEach((bar, index) => {
      expect(bar.getAttribute('aria-label')).toBe(labels[index]);
      expect(bar.getAttribute('aria-valuenow')).toBe(values[index]);
      expect(bar.getAttribute('aria-valuemax')).toBe('20');
      expect(bar.getAttribute('aria-valuetext')).toBe(`Потоплено кораблей: ${values[index]}`);

      const fill = bar.querySelector('.ui-progress__fill') as HTMLElement;
      expect(fill.style.width).toBe(expectedWidths[index]);
    });

    const rows = screen.getAllByRole('listitem');
    rows.forEach((row, index) => {
      expect(within(row).getByText(values[index])).toBeTruthy();
    });
  });

  it('renders real zero counts as 0 bars and 0 numbers rather than dashes', () => {
    renderChart({ '1': 0, '2': 0, '3': 0, '4': 0 });

    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(4);
    for (const bar of bars) {
      expect(bar.getAttribute('aria-valuenow')).toBe('0');
      expect((bar.querySelector('.ui-progress__fill') as HTMLElement).style.width).toBe('0%');
    }
    expect(screen.queryByText('—')).toBeNull();
    expect(screen.getAllByText('0')).toHaveLength(4);
  });

  it('renders localized English ship size labels and value text', async () => {
    renderChart(SHIPS, 'en');

    expect(await screen.findByRole('heading', { name: 'Sunk ships breakdown' })).toBeTruthy();
    expect(screen.getByText('All time')).toBeTruthy();
    expect(screen.getByText('1-deck')).toBeTruthy();
    expect(screen.getByText('4-deck')).toBeTruthy();

    const bars = screen.getAllByRole('progressbar');
    expect(bars[0].getAttribute('aria-valuetext')).toBe('Sunk ships: 20');
  });
});
