import type { ExtendedStats } from '@/features/profile';
import type { ComponentProps, FC } from 'react';

import { formatPercent } from '@/shared/i18n';
import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfileTabs } from './ProfileTabs';

const EXTENDED_STATS: ExtendedStats = {
  matches: 18,
  wins: 11,
  losses: 7,
  winRate: 11 / 18,
  avgAccuracy: 0.6,
  currentStreak: { result: 'win', length: 3 },
  bestStreak: { result: 'win', length: 5 },
  matchesByDay: [{ date: '2026-12-17', count: 18 }],
  shipsSunk: null,
  previousPeriod: null,
};

const extendedQueryMock = vi.hoisted(() => ({
  data: undefined as ExtendedStats | undefined,
  error: null as Error | null,
  isLoading: false,
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock('../../../../features/profile/api/useExtendedStatsQuery', () => ({
  useExtendedStatsQuery: () => extendedQueryMock,
}));

vi.mock('@/features/friends', () => ({
  PresenceVisibilityPanel: (({ userId }: { userId: string }) => (
    <div data-testid="presence-panel">{userId}</div>
  )) satisfies FC<{ userId: string }>,
  AddFriendModal: (() => null) satisfies FC,
  FriendRequestsPanel: (() => null) satisfies FC,
  FriendsList: (() => null) satisfies FC,
}));

const LocationProbe: FC = () => {
  const location = useLocation();
  return <div data-testid="location-probe">{`${location.pathname}${location.search}`}</div>;
};

const renderTabs = (props: Partial<ComponentProps<typeof ProfileTabs>> = {}, initialEntry = '/profile') =>
  render(
    <I18nTestProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ProfileTabs incomingCount={0} userId="user-1" {...props} />
        <LocationProbe />
      </MemoryRouter>
    </I18nTestProvider>,
  );

describe('ProfileTabs', () => {
  beforeEach(() => {
    extendedQueryMock.data = EXTENDED_STATS;
    extendedQueryMock.error = null;
    extendedQueryMock.isLoading = false;
    extendedQueryMock.isFetching = false;
  });

  it('renders unified extended stats tab by default without legacy wins cards and friends tab without count', () => {
    renderTabs();

    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('false');

    const statsControlsId = screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-controls');
    const statsPanel = document.getElementById(statsControlsId ?? '');
    expect(statsPanel?.hasAttribute('hidden')).toBe(false);
    const extended = within(statsPanel as HTMLElement).getByRole('region', { name: 'Расширенная статистика' });
    const kpiValues = Array.from(extended.querySelectorAll('.extended-stats-kpi .stat-card__value')).map(
      (node) => node.textContent,
    );
    expect(kpiValues).toEqual(['18', '11', '5', formatPercent(0.6, 'ru')]);
    expect(statsPanel?.querySelectorAll('.stat-card')).toHaveLength(4);
    expect(screen.getByRole('tablist').querySelectorAll('[role="tab"]')).toHaveLength(2);

    const friendsControlsId = screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-controls');
    const friendsPanel = document.getElementById(friendsControlsId ?? '');
    expect(friendsPanel?.hasAttribute('hidden')).toBe(true);
    expect(within(friendsPanel as HTMLElement).getByTestId('presence-panel').textContent).toBe('user-1');
  });

  it('shows incoming count badge and switches to friends content syncing ?tab=friends deep link', async () => {
    const user = userEvent.setup({ delay: null });
    renderTabs({ incomingCount: 2 });

    expect(screen.getByTestId('location-probe').textContent).toBe('/profile');
    const friendsTab = screen.getByRole('tab', { name: 'Друзья, входящих заявок: 2' });
    expect(within(friendsTab).getByText('2')).toBeTruthy();

    await user.click(friendsTab);

    expect(friendsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Друзья, входящих заявок: 2' })).toBeTruthy();
    expect(screen.getByTestId('presence-panel').textContent).toBe('user-1');
    expect(screen.getByTestId('location-probe').textContent).toBe('/profile?tab=friends');

    await user.click(screen.getByRole('tab', { name: 'Статистика' }));
    expect(screen.getByTestId('location-probe').textContent).toBe('/profile');
    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('true');
  });

  it('opens friends tab directly from ?tab=friends deep link and keeps other query params', async () => {
    const user = userEvent.setup({ delay: null });
    renderTabs({}, '/profile?tab=friends&from=email');

    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('presence-panel')).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Статистика' }));
    expect(screen.getByTestId('location-probe').textContent).toBe('/profile?from=email');
  });

  it('falls back to stats tab for unknown tab query values', () => {
    renderTabs({}, '/profile?tab=unknown');

    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('true');
  });

  it('passes onOpenOnlineLobby from profile tabs to extended stats empty state CTA', async () => {
    extendedQueryMock.data = {
      ...EXTENDED_STATS,
      matches: 0,
      wins: 0,
      losses: 0,
      winRate: null,
    };
    const onOpenOnlineLobby = vi.fn();
    const user = userEvent.setup({ delay: null });
    renderTabs({ onOpenOnlineLobby });

    const statsPanel = screen.getByRole('tabpanel', { name: 'Статистика' });
    await user.click(within(statsPanel).getByRole('button', { name: 'Играть онлайн' }));

    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  });
});
