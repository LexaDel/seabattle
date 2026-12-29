import type { ComponentProps } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ProfileStatsContent } from './ProfileStatsContent';

const renderContent = (props: Partial<ComponentProps<typeof ProfileStatsContent>> = {}) =>
  render(
    <I18nTestProvider>
      <ProfileStatsContent
        stats={{ wins: 7, losses: 3 }}
        isLoading={false}
        error={null}
        onRetry={() => {}}
        {...props}
      />
    </I18nTestProvider>,
  );

describe('ProfileStatsContent', () => {
  it('renders statistics with computed win rate', () => {
    renderContent();

    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('70%')).toBeTruthy();
    expect(screen.queryByText('Сыгранных матчей пока нет.')).toBeNull();
  });

  it('renders empty state and dash win rate without games', () => {
    renderContent({ stats: { wins: 0, losses: 0 } });

    expect(screen.getByText('Сыгранных матчей пока нет.')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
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
