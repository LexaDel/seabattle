import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ExtendedStatsKpi } from './ExtendedStatsKpi';

const renderKpi = (locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <ExtendedStatsKpi />
    </I18nTestProvider>,
  );

describe('ExtendedStatsKpi', () => {
  it('renders four KPI cards with placeholders instead of static HTML values and without deltas', () => {
    const { container } = renderKpi();

    for (const label of ['Всего матчей', 'Побед', 'Лучшая серия', 'Средняя точность']) {
      expect(screen.getByText(label)).toBeTruthy();
    }

    const kpiValues = container.querySelectorAll('.stat-card__value');
    expect(kpiValues).toHaveLength(4);
    for (const value of kpiValues) {
      expect(value.textContent).toBe('—');
    }

    expect(container.querySelectorAll('.stat-card')).toHaveLength(4);
    expect(container.querySelectorAll('.stat-card__delta')).toHaveLength(0);
    expect(screen.queryByText('128')).toBeNull();
    expect(screen.queryByText('74')).toBeNull();
    expect(screen.queryByText('42%')).toBeNull();
  });

  it('renders localized English KPI labels', async () => {
    renderKpi('en');

    expect(await screen.findByText('Total matches')).toBeTruthy();
    expect(screen.getByText('Wins')).toBeTruthy();
    expect(screen.getByText('Best streak')).toBeTruthy();
    expect(screen.getByText('Average accuracy')).toBeTruthy();
  });
});
