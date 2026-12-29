import type { FC, ReactNode } from 'react';

import { ApiError } from '@/shared/api';
import { I18nTestProvider, TEST_TOKENS, createDeferred, seedAuthTokens } from '@/test/authTestUtils';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendRequestView, FriendsOverview } from '../../model';

import { acceptFriendRequest, declineFriendRequest, getFriends } from '../../api/friendsApi';
import { FRIENDS_QUERY_KEY } from '../../model';
import { FriendRequestsPanel } from './index';

vi.mock('../../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const createRequest = (id: string, senderName: string, receiverName = 'Me', receiverId = 'me'): FriendRequestView => ({
  id,
  sender: { userId: `user-${senderName}`, displayName: senderName },
  receiver: { userId: receiverId, displayName: receiverName },
  status: 'PENDING',
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
  respondedAt: null,
});

const createOverview = (partial: Partial<FriendsOverview> = {}): FriendsOverview => ({
  friends: [],
  incoming: [],
  outgoing: [],
  ...partial,
});

const getAnnouncement = () => document.querySelector('.friend-requests__sr-only')?.textContent;

describe('FriendRequestsPanel', () => {
  let queryClient: QueryClient;
  let overview: FriendsOverview;

  const Wrapper: FC<{ children: ReactNode }> = ({ children }) => (
    <I18nTestProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </I18nTestProvider>
  );

  const renderPanel = () => render(<FriendRequestsPanel />, { wrapper: Wrapper });

  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
    overview = createOverview();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.mocked(getFriends).mockImplementation(async () => overview);
    vi.mocked(acceptFriendRequest).mockImplementation(async (_token, requestId) => {
      const found = overview.incoming.find((item) => item.id === requestId);
      overview = {
        ...overview,
        incoming: overview.incoming.filter((item) => item.id !== requestId),
      };
      return {
        friendship: {
          id: `friendship-${requestId}`,
          userId: found?.sender.userId ?? 'friend',
          displayName: found?.sender.displayName ?? 'Friend',
          createdAt: '2026-12-28T11:00:00.000Z',
        },
      };
    });
    vi.mocked(declineFriendRequest).mockImplementation(async (_token, requestId) => {
      const found = overview.incoming.find((item) => item.id === requestId);
      overview = {
        ...overview,
        incoming: overview.incoming.filter((item) => item.id !== requestId),
      };
      return { request: { ...(found ?? createRequest(requestId, 'Bob')), status: 'DECLINED' } };
    });
  });

  it('shows loading state while overview is being loaded', async () => {
    const deferred = createDeferred<FriendsOverview>();
    vi.mocked(getFriends).mockReturnValue(deferred.promise);

    renderPanel();

    expect(screen.getByRole('status').textContent).toBe('Загружаем друзей…');
    expect(screen.queryByText('Входящие заявки')).toBeNull();

    await act(async () => {
      deferred.resolve(overview);
    });

    await waitFor(() => {
      expect(screen.queryByText('Загружаем друзей…')).toBeNull();
    });
  });

  it('hides sections when there are no incoming or outgoing requests', async () => {
    renderPanel();

    await waitFor(() => {
      expect(getFriends).toHaveBeenCalled();
    });
    expect(screen.queryByText('Входящие заявки')).toBeNull();
    expect(screen.queryByText('Исходящие заявки')).toBeNull();
  });

  it('renders incoming senders with accept/decline and outgoing receivers with waiting status and no cancel', async () => {
    overview = createOverview({
      incoming: [createRequest('in-1', 'Bob'), createRequest('in-2', 'Carol')],
      outgoing: [createRequest('out-1', 'Me', 'Dave', 'user-dave')],
    });

    renderPanel();

    const incomingSection = await screen.findByRole('region', { name: 'Входящие заявки' });
    const outgoingSection = screen.getByRole('region', { name: 'Исходящие заявки' });

    expect(within(incomingSection).getByText('Bob')).toBeTruthy();
    expect(within(incomingSection).getByText('Carol')).toBeTruthy();
    expect(within(incomingSection).getAllByRole('button', { name: 'Принять' })).toHaveLength(2);
    expect(within(incomingSection).getAllByRole('button', { name: 'Отклонить' })).toHaveLength(2);

    expect(within(outgoingSection).getByText('Dave')).toBeTruthy();
    expect(within(outgoingSection).getByText('Ожидает ответа')).toBeTruthy();
    expect(within(outgoingSection).queryByRole('button')).toBeNull();
  });

  it('blocks repeated retry clicks while overview refetch is pending and keeps focus on retry button', async () => {
    const retryDeferred = createDeferred<FriendsOverview>();
    vi.mocked(getFriends)
      .mockRejectedValueOnce(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR))
      .mockImplementationOnce(() => retryDeferred.promise);
    const user = userEvent.setup();

    renderPanel();

    const retryButton = await screen.findByRole('button', { name: 'Повторить' });
    await user.click(retryButton);

    expect(retryButton.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(retryButton);

    await user.click(retryButton);
    expect(getFriends).toHaveBeenCalledTimes(2);

    await act(async () => {
      retryDeferred.resolve(createOverview({ incoming: [createRequest('in-1', 'Bob')] }));
    });

    await screen.findByRole('region', { name: 'Входящие заявки' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('sets aria-busy on container during initial load', async () => {
    const deferred = createDeferred<FriendsOverview>();
    vi.mocked(getFriends).mockReturnValueOnce(deferred.promise);
    renderPanel();

    const busyContainer = document.querySelector('.friend-requests');
    expect(busyContainer?.getAttribute('aria-busy')).toBe('true');

    await act(async () => {
      deferred.resolve(createOverview());
    });

    await waitFor(() => {
      expect(document.querySelector('.friend-requests')?.getAttribute('aria-busy')).toBeNull();
    });
  });

  it('shows overview error with retry when initial load fails', async () => {
    vi.mocked(getFriends)
      .mockRejectedValueOnce(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR))
      .mockImplementationOnce(async () => overview);

    const user = userEvent.setup();
    renderPanel();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Не удалось подключиться к серверу');

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(getFriends).toHaveBeenCalledTimes(2);
  });

  it('keeps loaded lists visible when a background refetch fails and retries', async () => {
    overview = createOverview({ incoming: [createRequest('in-1', 'Bob')] });
    const user = userEvent.setup();
    renderPanel();

    await screen.findByRole('region', { name: 'Входящие заявки' });
    vi.mocked(getFriends).mockRejectedValueOnce(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR));

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY });
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Не удалось подключиться к серверу');
    expect(screen.getByRole('region', { name: 'Входящие заявки' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(screen.getByRole('region', { name: 'Входящие заявки' })).toBeTruthy();
  });

  it('accepts an incoming request, blocks repeated actions while pending and removes row on server confirmation', async () => {
    overview = createOverview({
      incoming: [createRequest('in-1', 'Bob')],
      outgoing: [createRequest('out-1', 'Me', 'Dave', 'user-dave')],
    });

    const deferred = createDeferred<Awaited<ReturnType<typeof acceptFriendRequest>>>();
    vi.mocked(acceptFriendRequest).mockImplementationOnce(() => deferred.promise);

    const user = userEvent.setup();
    renderPanel();

    const incomingSection = await screen.findByRole('region', { name: 'Входящие заявки' });
    const acceptButton = within(incomingSection).getByRole('button', { name: 'Принять' });
    const declineButton = within(incomingSection).getByRole('button', { name: 'Отклонить' });

    await user.click(acceptButton);

    const row = acceptButton.closest('li');
    expect(row?.getAttribute('aria-busy')).toBe('true');
    expect(acceptButton.getAttribute('aria-disabled')).toBe('true');
    expect(declineButton.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(acceptButton);
    expect(within(incomingSection).getByText('Bob')).toBeTruthy();

    await user.click(declineButton);
    await user.click(acceptButton);
    expect(acceptFriendRequest).toHaveBeenCalledTimes(1);
    expect(declineFriendRequest).not.toHaveBeenCalled();

    overview = {
      ...overview,
      incoming: [],
      friends: [{ userId: 'user-Bob', displayName: 'Bob', online: true }],
    };
    await act(async () => {
      deferred.resolve({
        friendship: {
          id: 'fs-1',
          userId: 'user-Bob',
          displayName: 'Bob',
          createdAt: '2026-12-28T11:00:00.000Z',
        },
      });
    });

    await waitFor(() => {
      expect(screen.queryByText('Bob')).toBeNull();
    });
    expect(getAnnouncement()).toBe('Вы приняли заявку от Bob');
    // Outgoing section unaffected
    expect(screen.getByRole('region', { name: 'Исходящие заявки' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Входящие заявки' })).toBeNull();
  });

  it('declines an incoming request, blocks parallel accept while busy and removes row on confirmation', async () => {
    overview = createOverview({
      incoming: [createRequest('in-1', 'Bob')],
    });

    const deferred = createDeferred<Awaited<ReturnType<typeof declineFriendRequest>>>();
    vi.mocked(declineFriendRequest).mockImplementationOnce(() => deferred.promise);

    const user = userEvent.setup();
    renderPanel();

    const incomingSection = await screen.findByRole('region', { name: 'Входящие заявки' });
    const declineButton = within(incomingSection).getByRole('button', { name: 'Отклонить' });
    const acceptButton = within(incomingSection).getByRole('button', { name: 'Принять' });

    await user.click(declineButton);
    await user.click(declineButton);

    expect(declineFriendRequest).toHaveBeenCalledTimes(1);
    expect(declineFriendRequest).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'in-1');
    expect(document.activeElement).toBe(declineButton);

    await user.click(acceptButton);
    expect(acceptFriendRequest).not.toHaveBeenCalled();

    overview = { ...overview, incoming: [] };
    await act(async () => {
      deferred.resolve({ request: { ...createRequest('in-1', 'Bob'), status: 'DECLINED' } });
    });

    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Входящие заявки' })).toBeNull();
    });
    expect(getAnnouncement()).toBe('Заявка от Bob отклонена');
  });

  it('keeps failed accept row in list with inline error and allows retry until success', async () => {
    overview = createOverview({
      incoming: [createRequest('in-1', 'Bob'), createRequest('in-2', 'Carol')],
    });

    const errorDeferred = createDeferred<Awaited<ReturnType<typeof acceptFriendRequest>>>();
    vi.mocked(acceptFriendRequest)
      .mockImplementationOnce(() => errorDeferred.promise)
      .mockImplementationOnce(async (_token, requestId) => {
        overview = { ...overview, incoming: overview.incoming.filter((item) => item.id !== requestId) };
        return {
          friendship: {
            id: 'fs-retry',
            userId: 'user-Bob',
            displayName: 'Bob',
            createdAt: '2026-12-28T11:00:00.000Z',
          },
        };
      });

    const user = userEvent.setup();
    renderPanel();

    const incomingSection = await screen.findByRole('region', { name: 'Входящие заявки' });
    const rows = within(incomingSection).getAllByRole('listitem');
    const firstAccept = within(rows[0]).getByRole('button', { name: 'Принять' });
    const secondAccept = within(rows[1]).getByRole('button', { name: 'Принять' });

    await user.click(firstAccept);
    // Other row is independent and not marked busy
    expect(secondAccept.getAttribute('aria-disabled')).toBeNull();

    await act(async () => {
      errorDeferred.reject(new ApiError('Already friends', 409, ERROR_CODES.ALREADY_FRIENDS));
    });

    const rowAlert = await within(rows[0]).findByRole('alert');
    expect(rowAlert.textContent).toBe('Вы уже друзья с этим пользователем.');
    expect(within(incomingSection).getByText('Bob')).toBeTruthy();
    expect(getAnnouncement()).toBe('');

    await user.click(within(rows[0]).getByRole('button', { name: 'Принять' }));

    await waitFor(() => {
      expect(within(incomingSection).queryByText('Bob')).toBeNull();
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(getAnnouncement()).toBe('Вы приняли заявку от Bob');
  });

  it('keeps failed decline row with inline network error', async () => {
    overview = createOverview({ incoming: [createRequest('in-1', 'Bob')] });
    vi.mocked(declineFriendRequest).mockRejectedValue(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR));

    const user = userEvent.setup();
    renderPanel();

    const incomingSection = await screen.findByRole('region', { name: 'Входящие заявки' });
    await user.click(within(incomingSection).getByRole('button', { name: 'Отклонить' }));

    const alert = await within(incomingSection).findByRole('alert');
    expect(alert.textContent).toBe('Не удалось подключиться к серверу');
    expect(within(incomingSection).getByText('Bob')).toBeTruthy();
    expect(getAnnouncement()).toBe('');
  });
});
