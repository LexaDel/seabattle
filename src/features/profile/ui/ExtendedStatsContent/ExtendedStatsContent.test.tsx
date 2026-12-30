import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ExtendedStatsContent } from './ExtendedStatsContent';

const renderContent = (locale: 'ru' | 'en' = 'ru') =>
  render(
    <I18nTestProvider locale={locale}>
      <ExtendedStatsContent />
    </I18nTestProvider>,
  );

describe('ExtendedStatsContent', () => {
  it('composes KPI block and dashboard panels inside a labeled region', () => {
    const { container } = renderContent();

    const region = screen.getByRole('region', { name: 'Расширенная статистика' });
    expect(container.querySelector('.extended-stats-kpi')).not.toBeNull();
    expect(within(region).getByText('Всего матчей')).toBeTruthy();
    expect(container.querySelectorAll('.stat-card__delta')).toHaveLength(0);
  });

  it('renders daily matches and ratio panels with accessible chart placeholders and no draws', () => {
    const { container } = renderContent();

    expect(screen.getByRole('heading', { name: 'Матчи по дням' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Соотношение' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Матчи по дням' })).toBeTruthy();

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
