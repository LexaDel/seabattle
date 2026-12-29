import type { FriendsOverview } from '@/features/friends';
import type { ReactNode } from 'react';

import { I18nTestProvider, QueryTestProvider, TEST_TOKENS, TEST_USER, seedAuthTokens } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getFriends, setPresenceMode } from '../../../../features/friends/api/friendsApi';
import { ProfileScreen } from './ProfileScreen';

const profileQuery = vi.hoisted(() => ({
  data: { wins: 7, losses: 3 } as { wins: number; losses: number } | undefined,
  error: null as Error | null,
  isLoading: false,
  refetch: vi.fn(),
}));

const logout = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('../../../../features/profile/api/useProfileQuery', () => ({ useProfileQuery: () => profileQuery }));
vi.mock('../../../../features/auth/model/useAuth', () => ({ useAuth: () => ({ user: TEST_USER, logout }) }));
vi.mock('../../../../features/friends/api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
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

const renderScreen = (ui: ReactNode) =>
  render(
    <I18nTestProvider>
      <QueryTestProvider>{ui}</QueryTestProvider>
    </I18nTestProvider>,
  );

describe('ProfileScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
    Object.assign(profileQuery, {
      data: { wins: 7, losses: 3 },
      error: null,
      isLoading: false,
    });
    vi.mocked(getFriends).mockResolvedValue(createOverview());
    vi.mocked(setPresenceMode).mockResolvedValue({ mode: 'INVISIBLE' });
  });

  it('shows the display name and statistics in the default tab', () => {
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('70%')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('tabpanel', { name: 'Статистика' })).toBeTruthy();
  });

  it('shows no win rate without games', () => {
    profileQuery.data = { wins: 0, losses: 0 };
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    expect(screen.getByText('Сыгранных матчей пока нет.')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('retries a failed statistics request', async () => {
    const user = userEvent.setup();
    profileQuery.data = undefined;
    profileQuery.error = new Error('Network down');
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    expect(screen.getByRole('alert').textContent).toContain('Произошла ошибка. Попробуйте ещё раз.');

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(profileQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('logs out from the profile page', async () => {
    const user = userEvent.setup();
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('switches between profile tabs with click and keyboard', async () => {
    const user = userEvent.setup();
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    const statsTab = screen.getByRole('tab', { name: 'Статистика' });
    const friendsTab = screen.getByRole('tab', { name: 'Друзья' });
    statsTab.focus();

    await user.keyboard('{ArrowRight}');

    expect(friendsTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(friendsTab);
    expect(screen.getByRole('tabpanel', { name: 'Друзья' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Отображаться офлайн' })).toBeTruthy();

    await user.keyboard('{ArrowLeft}');

    expect(statsTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(statsTab);

    await user.keyboard('{End}');
    expect(friendsTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(statsTab.getAttribute('aria-selected')).toBe('true');

    await user.click(friendsTab);
    expect(friendsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Друзья' })).toBeTruthy();
  });

  it('shows the incoming request count on the friends tab', async () => {
    vi.mocked(getFriends).mockResolvedValue(createOverview(2));
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    const friendsTab = await screen.findByRole('tab', { name: 'Друзья, входящих заявок: 2' });

    expect(within(friendsTab).getByText('2')).toBeTruthy();
  });
});
