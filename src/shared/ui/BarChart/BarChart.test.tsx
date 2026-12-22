import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BarChart } from './BarChart';

describe('BarChart', () => {
  it('renders labels and bars', () => {
    const { container } = render(
      <BarChart
        ariaLabel="Матчи по дням"
        items={[
          { label: '1', value: 3, title: 'Побед: 2, Поражений: 1' },
          { label: '2', value: 1, tone: 'loss', title: 'Побед: 0, Поражений: 1' },
        ]}
      />,
    );

    expect(screen.getByRole('img', { name: 'Матчи по дням' })).toBeTruthy();
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.ui-bar-chart__bar')).toHaveLength(2);
    expect(container.querySelector('.ui-bar-chart__bar--loss')).toBeTruthy();
    expect(container.querySelector('table')).toBeTruthy();
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
  });

  it('uses explicit max and falls back to numeric value when title is missing', () => {
    render(<BarChart ariaLabel="Тест" max={10} items={[{ label: 'A', value: 0 }]} />);

    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
  });
});
