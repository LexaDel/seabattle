import type { ComponentProps } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ProfileStatsContent } from './ProfileStatsContent';

vi.mock('../../../../features/profile/api/useExtendedStatsQuery', () => ({
  useExtendedStatsQuery: () => ({ data: undefined }),
}));

const noop = vi.fn();

const renderContent = (props: Partial<ComponentProps<typeof ProfileStatsContent>> = {}) =>
  render(
    <I18nTestProvider>
      <ProfileStatsContent stats={{ wins: 7, losses: 3 }} isLoading={false} error={null} onRetry={noop} {...props} />
    </I18nTestProvider>,
  );

const getBasicStats = (container: HTMLElement) => {
  const element = container.querySelector('.profile-stats-content__stats');
  expect(element).not.toBeNull();
  return element as HTMLElement;
};

describe('ProfileStatsContent', () => {
  it('renders statistics with computed win rate and extended section in the same tab', () => {
    const { container } = renderContent();
    const basicStats = getBasicStats(container);

    expect(within(basicStats).getByText('7')).toBeTruthy();
    expect(within(basicStats).getByText('3')).toBeTruthy();
    expect(within(basicStats).getByText('70%')).toBeTruthy();
    expect(screen.queryByText('Сыгранных матчей пока нет.')).toBeNull();
    expect(
      within(screen.getByRole('region', { name: 'Расширенная статистика' })).getAllByText('—').length,
    ).toBeGreaterThan(0);
  });

  it('renders empty state and dash win rate without games', () => {
    const { container } = renderContent({ stats: { wins: 0, losses: 0 } });

    expect(screen.getByText('Сыгранных матчей пока нет.')).toBeTruthy();
    expect(within(getBasicStats(container)).getByText('—')).toBeTruthy();
  });

  it('renders loading status without stats', () => {
    renderContent({ stats: undefined, isLoading: true });

    expect(screen.getByRole('status').textContent).toBe('Загрузка статистики…');
  });

  it('renders error alert and calls onRetry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    renderContent({ stats: undefined, error: new Error('Network down'), onRetry });

    expect(screen.getByRole('alert')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
