import type { FC, ReactNode } from 'react';

import { ApiError } from '@/shared/api';
import { I18nTestProvider, TEST_TOKENS, createDeferred, seedAuthTokens } from '@/test/authTestUtils';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendRequestView, FriendsOverview } from '../model';

import { getFriends } from '../api/friendsApi';
import { FriendRequestsPanel } from './FriendRequestsPanel';
import { FriendsList } from './FriendsList';

vi.mock('../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const INCOMING: FriendRequestView = {
  id: 'req-in-1',
  sender: { userId: 'u-carol', displayName: 'Carol' },
  receiver: { userId: 'me', displayName: 'Me' },
  status: 'PENDING',
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
  respondedAt: null,
};

const OVERVIEW_WITH_DATA: FriendsOverview = {
  friends: [{ userId: 'u-bob', displayName: 'Bob', online: true }],
  incoming: [INCOMING],
  outgoing: [],
};

const OVERVIEW_EMPTY: FriendsOverview = {
  friends: [],
  incoming: [],
  outgoing: [],
};

const CombinedBlocks: FC = () => (
  <>
    <FriendRequestsPanel />
    <FriendsList />
  </>
);

describe('Friends overview network blocks (GET /friends shared state)', () => {
  let queryClient: QueryClient;

  const Wrapper: FC<{ children: ReactNode }> = ({ children }) => (
    <I18nTestProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </I18nTestProvider>
  );

  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('renders a single loading indicator and aria-busy without false empty states, then shows data', async () => {
    const deferred = createDeferred<FriendsOverview>();
    vi.mocked(getFriends).mockReturnValueOnce(deferred.promise);
    const { container } = render(<CombinedBlocks />, { wrapper: Wrapper });

    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe('Загружаем друзей…');
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText('У вас пока нет друзей')).toBeNull();
    expect(container.querySelectorAll('.friends-list')).toHaveLength(0);

    await act(async () => {
      deferred.resolve(OVERVIEW_WITH_DATA);
    });

    await screen.findByRole('region', { name: 'Список друзей' });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('У вас пока нет друзей')).toBeNull();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('Carol')).toBeTruthy();
  });

  it('renders a single error Alert and retry on initial failure, recovers on retry, never shows false empty state', async () => {
    vi.mocked(getFriends)
      .mockRejectedValueOnce(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR))
      .mockResolvedValueOnce(OVERVIEW_WITH_DATA);
    const user = userEvent.setup();
    render(<CombinedBlocks />, { wrapper: Wrapper });

    const alerts = await screen.findAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].textContent).toContain('Не удалось подключиться к серверу');
    expect(screen.queryByText('У вас пока нет друзей')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Список друзей' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    await screen.findByRole('region', { name: 'Список друзей' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('Carol')).toBeTruthy();
  });

  it('keeps BOTH loaded requests and friends list visible on background refetch error and recovers', async () => {
    vi.mocked(getFriends).mockResolvedValueOnce(OVERVIEW_WITH_DATA);
    vi.mocked(getFriends).mockRejectedValueOnce(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR));
    vi.mocked(getFriends).mockResolvedValue(OVERVIEW_WITH_DATA);
    const user = userEvent.setup();

    render(<CombinedBlocks />, { wrapper: Wrapper });
    await screen.findByRole('region', { name: 'Список друзей' });

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['friends'] });
    });

    const alerts = await screen.findAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Входящие заявки' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Список друзей' })).toBeTruthy();
    expect(screen.getByText('Carol')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.queryByText('У вас пока нет друзей')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('Carol')).toBeTruthy();
  });

  it('shows empty state and hides empty request sections when overview is empty', async () => {
    vi.mocked(getFriends).mockResolvedValue(OVERVIEW_EMPTY);
    render(<CombinedBlocks />, { wrapper: Wrapper });

    await screen.findByText('У вас пока нет друзей');
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
