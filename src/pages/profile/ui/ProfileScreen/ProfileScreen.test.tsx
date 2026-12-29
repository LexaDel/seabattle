import type { AuthUser } from '@/features/auth';
import type { FriendsOverview } from '@/features/friends';
import type { FC } from 'react';

import { renderWithI18n, TEST_USER } from '@/test/authTestUtils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfileScreen } from './ProfileScreen';

const profileQuery = vi.hoisted(() => ({
  data: { wins: 7, losses: 3 } as { wins: number; losses: number } | undefined,
  error: null as Error | null,
  isLoading: false,
  refetch: vi.fn(),
}));

const friendsQuery = vi.hoisted(() => ({
  data: undefined as FriendsOverview | undefined,
}));

const authState = vi.hoisted(() => ({
  user: null as AuthUser | null,
  logout: vi.fn(),
}));

vi.mock('../../../../features/profile/api/useProfileQuery', () => ({ useProfileQuery: () => profileQuery }));
vi.mock('../../../../features/friends/api/useFriendsQuery', () => ({ useFriendsQuery: () => friendsQuery }));
vi.mock('../../../../features/auth/model/useAuth', () => ({
  useAuth: () => ({ user: authState.user, logout: authState.logout }),
}));

interface ProfileTabsStubProps {
  stats?: { wins: number; losses: number };
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  incomingCount: number;
  userId: string;
  onOpenOnlineLobby?: () => void;
}

vi.mock('./ProfileTabs', () => ({
  ProfileTabs: (({
    stats,
    isLoading,
    error,
    onRetry,
    incomingCount,
    userId,
    onOpenOnlineLobby,
  }: ProfileTabsStubProps) => (
    <div
      data-testid="profile-tabs"
      data-stats={stats ? `${stats.wins}:${stats.losses}` : ''}
      data-loading={String(isLoading)}
      data-error={error?.message ?? ''}
      data-incoming-count={String(incomingCount)}
      data-user-id={userId}
    >
      <button type="button" onClick={onRetry}>
        stub-retry
      </button>
      <button type="button" onClick={onOpenOnlineLobby}>
        stub-open-online
      </button>
    </div>
  )) satisfies FC<ProfileTabsStubProps>,
}));

const createOverview = (incomingCount = 0): FriendsOverview => ({
  friends: [],
  incoming: Array.from({ length: incomingCount }, (_, index) => ({
    id: `request-${index + 1}`,
    sender: { userId: `friend-${index + 1}`, displayName: `Friend ${index + 1}` },
    receiver: { userId: TEST_USER.id, displayName: TEST_USER.displayName },
    status: 'PENDING',
    createdAt: '2026-12-29T10:00:00.000Z',
    updatedAt: '2026-12-29T10:00:00.000Z',
    respondedAt: null,
  })),
  outgoing: [],
});

describe('ProfileScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = TEST_USER;
    profileQuery.data = { wins: 7, losses: 3 };
    profileQuery.error = null;
    profileQuery.isLoading = false;
    friendsQuery.data = createOverview(0);
  });

  it('shows the display name and passes stats and incoming count to profile tabs', () => {
    const onBack = vi.fn();
    friendsQuery.data = createOverview(3);
    renderWithI18n(<ProfileScreen onBack={onBack} />);

    expect(screen.getByText(TEST_USER.displayName)).toBeTruthy();
    const tabs = screen.getByTestId('profile-tabs');
    expect(tabs.getAttribute('data-stats')).toBe('7:3');
    expect(tabs.getAttribute('data-loading')).toBe('false');
    expect(tabs.getAttribute('data-error')).toBe('');
    expect(tabs.getAttribute('data-incoming-count')).toBe('3');
    expect(tabs.getAttribute('data-user-id')).toBe(TEST_USER.id);
  });

  it('passes loading and error states and triggers refetch on retry callback', async () => {
    const user = userEvent.setup({ delay: null });
    profileQuery.data = undefined;
    profileQuery.isLoading = true;
    profileQuery.error = new Error('Network down');
    renderWithI18n(<ProfileScreen onBack={vi.fn()} />);

    const tabs = screen.getByTestId('profile-tabs');
    expect(tabs.getAttribute('data-stats')).toBe('');
    expect(tabs.getAttribute('data-loading')).toBe('true');
    expect(tabs.getAttribute('data-error')).toBe('Network down');

    await user.click(screen.getByRole('button', { name: 'stub-retry' }));
    expect(profileQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to zero incoming count without friends overview and passes onOpenOnlineLobby', async () => {
    const user = userEvent.setup({ delay: null });
    const onOpenOnlineLobby = vi.fn();
    friendsQuery.data = undefined;
    renderWithI18n(<ProfileScreen onBack={vi.fn()} onOpenOnlineLobby={onOpenOnlineLobby} />);

    expect(screen.getByTestId('profile-tabs').getAttribute('data-incoming-count')).toBe('0');

    await user.click(screen.getByRole('button', { name: 'stub-open-online' }));
    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  });

  it('calls onBack from the header back action and logout from logout button', async () => {
    const user = userEvent.setup({ delay: null });
    const onBack = vi.fn();
    renderWithI18n(<ProfileScreen onBack={onBack} />);

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(onBack).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    expect(authState.logout).toHaveBeenCalledTimes(1);
  });

  it('handles missing user gracefully in props passed to children', () => {
    authState.user = null;
    renderWithI18n(<ProfileScreen onBack={vi.fn()} />);

    expect(screen.getByTestId('profile-tabs').getAttribute('data-user-id')).toBe('');
  });
});
