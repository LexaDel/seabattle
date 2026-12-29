import type { AuthStatus, AuthUser } from '@/features/auth';
import type { FakeSocket } from '@/test/socketTestUtils';

import { socketSessionManager } from '@/shared/api';
import { TEST_TOKENS, TEST_USER } from '@/test/authTestUtils';
import { FakeSocket as FakeSocketClass } from '@/test/socketTestUtils';
import { FRIENDS_EVENTS } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendRequestView, FriendsOverview } from './types';

import { FRIENDS_QUERY_KEY } from './friendsCache';
import { FriendsRealtimeBridge } from './FriendsRealtimeBridge';

const socketApi = vi.hoisted(() => ({
  createSocket: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  status: 'authenticated' as AuthStatus,
  user: null as AuthUser | null,
}));

vi.mock('../../../shared/api/socket', () => socketApi);
vi.mock('../../auth/model/useAuth', () => ({
  useAuth: () => ({ status: authState.status, user: authState.user }),
}));

const USER_ID = TEST_USER.id;
const FRIEND_ONE = { userId: 'friend-1', displayName: 'Alice', online: false };
const FRIEND_TWO = { userId: 'friend-2', displayName: 'Bob', online: true };

function createRequest(overrides: Partial<FriendRequestView> = {}): FriendRequestView {
  return {
    id: 'request-1',
    sender: { userId: USER_ID, displayName: 'Me' },
    receiver: { userId: FRIEND_ONE.userId, displayName: FRIEND_ONE.displayName },
    status: 'PENDING',
    createdAt: '2026-12-28T10:00:00.000Z',
    updatedAt: '2026-12-28T10:00:00.000Z',
    respondedAt: null,
    ...overrides,
  };
}

function createOverview(overrides: Partial<FriendsOverview> = {}): FriendsOverview {
  return {
    friends: [FRIEND_ONE, FRIEND_TWO],
    incoming: [],
    outgoing: [],
    ...overrides,
  };
}

function renderBridge(queryClient: QueryClient) {
  return render(
    <QueryClientProvider client={queryClient}>
      <FriendsRealtimeBridge />
      <span>friends content</span>
    </QueryClientProvider>,
  );
}

describe('FriendsRealtimeBridge', () => {
  let queryClient: QueryClient;
  let sockets: FakeSocket[];

  beforeEach(() => {
    vi.resetAllMocks();
    socketSessionManager.setSession(null, null);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    sockets = [];
    socketApi.createSocket.mockImplementation((accessToken: string) => {
      const socket = new FakeSocketClass(accessToken);
      sockets.push(socket);
      return socket.asSocket();
    });
    authState.status = 'authenticated';
    authState.user = TEST_USER;
  });

  function startSession(userId = USER_ID): FakeSocket {
    act(() => {
      socketSessionManager.setSession(TEST_TOKENS.accessToken, userId);
    });
    expect(sockets.length).toBeGreaterThan(0);
    return sockets[sockets.length - 1];
  }

  it('updates only the matching friend online field from a valid presence event', () => {
    const overview = createOverview({ incoming: [createRequest()] });
    queryClient.setQueryData(FRIENDS_QUERY_KEY, overview);
    renderBridge(queryClient);
    const socket = startSession();

    expect(screen.getByText('friends content')).toBeTruthy();

    act(() => {
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: FRIEND_ONE.userId, online: true });
    });

    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toEqual({
      ...overview,
      friends: [{ ...FRIEND_ONE, online: true }, FRIEND_TWO],
    });

    const unchanged = queryClient.getQueryData(FRIENDS_QUERY_KEY);
    act(() => {
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: FRIEND_ONE.userId, online: true });
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: 'unknown-user', online: false });
    });
    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBe(unchanged);
  });

  it('invalidates friends overview on accepted request update so passive sender and other tabs see new friend', () => {
    const overview = createOverview({
      outgoing: [createRequest()],
      incoming: [createRequest({ id: 'req-in', sender: { userId: 'other-sender', displayName: 'Sender' } })],
    });
    queryClient.setQueryData(FRIENDS_QUERY_KEY, overview);
    renderBridge(queryClient);
    const socket = startSession();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, { request: createRequest({ status: 'PENDING' }) });
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, { request: createRequest({ status: 'DECLINED' }) });
    });
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(queryClient.getQueryData<FriendsOverview>(FRIENDS_QUERY_KEY)?.outgoing).toEqual([]);

    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, {
        request: createRequest({ status: 'ACCEPTED', respondedAt: '2026-12-28T10:05:00.000Z' }),
      });
    });
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });

    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, {
        request: createRequest({
          id: 'req-in',
          status: 'ACCEPTED',
          sender: { userId: 'other-sender', displayName: 'Sender' },
          receiver: { userId: USER_ID, displayName: 'Me' },
        }),
      });
    });
    expect(invalidateSpy).toHaveBeenCalledTimes(2);
  });

  it('ignores invalid presence payloads and malformed cached data', () => {
    const overview = createOverview();
    queryClient.setQueryData(FRIENDS_QUERY_KEY, overview);
    renderBridge(queryClient);
    const socket = startSession();

    act(() => {
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, {
        userId: FRIEND_ONE.userId,
        online: true,
        email: 'alice@example.com',
      });
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: FRIEND_ONE.userId, online: 'yes' });
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, null);
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: '', online: true });
    });

    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBe(overview);

    queryClient.setQueryData(FRIENDS_QUERY_KEY, { friends: 'broken' });
    act(() => {
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: FRIEND_ONE.userId, online: true });
    });
    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toEqual({ friends: 'broken' });

    queryClient.setQueryData(FRIENDS_QUERY_KEY, null);
    act(() => {
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: FRIEND_ONE.userId, online: true });
    });
    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBeNull();

    queryClient.removeQueries({ queryKey: FRIENDS_QUERY_KEY });
    act(() => {
      socket.fire(FRIENDS_EVENTS.PRESENCE_UPDATED, { userId: FRIEND_ONE.userId, online: true });
    });
    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBeUndefined();
  });

  it('updates cached incoming and outgoing requests and removes processed requests', () => {
    const overview = createOverview({
      incoming: [
        createRequest({
          id: 'incoming-old',
          sender: { userId: FRIEND_TWO.userId, displayName: FRIEND_TWO.displayName },
          receiver: { userId: USER_ID, displayName: 'Me' },
          createdAt: '2026-12-28T09:00:00.000Z',
        }),
      ],
      outgoing: [],
    });
    queryClient.setQueryData(FRIENDS_QUERY_KEY, overview);
    renderBridge(queryClient);
    const socket = startSession();

    const incomingNew = createRequest({
      id: 'incoming-new',
      sender: { userId: FRIEND_ONE.userId, displayName: FRIEND_ONE.displayName },
      receiver: { userId: USER_ID, displayName: 'Me' },
      createdAt: '2026-12-28T10:00:00.000Z',
    });
    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_NEW, { request: incomingNew });
    });

    const withIncoming = queryClient.getQueryData<FriendsOverview>(FRIENDS_QUERY_KEY);
    expect(withIncoming?.incoming.map((request) => request.id)).toEqual(['incoming-new', 'incoming-old']);
    expect(withIncoming?.outgoing).toEqual([]);

    const outgoing = createRequest({
      id: 'outgoing-1',
      sender: { userId: USER_ID, displayName: 'Me' },
      receiver: { userId: FRIEND_TWO.userId, displayName: FRIEND_TWO.displayName },
    });
    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, { request: outgoing });
    });

    const withOutgoing = queryClient.getQueryData<FriendsOverview>(FRIENDS_QUERY_KEY);
    expect(withOutgoing?.outgoing).toEqual([outgoing]);
    expect(withOutgoing?.incoming.map((request) => request.id)).toEqual(['incoming-new', 'incoming-old']);

    const acceptedOutgoing = {
      ...outgoing,
      status: 'ACCEPTED' as const,
      respondedAt: '2026-12-28T10:05:00.000Z',
    };
    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, { request: acceptedOutgoing });
    });

    const afterAccept = queryClient.getQueryData<FriendsOverview>(FRIENDS_QUERY_KEY);
    expect(afterAccept?.outgoing).toEqual([]);
    expect(afterAccept?.incoming.map((request) => request.id)).toEqual(['incoming-new', 'incoming-old']);

    const unchanged = afterAccept;
    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_NEW, {
        request: createRequest({
          id: 'foreign-request',
          sender: { userId: FRIEND_ONE.userId, displayName: FRIEND_ONE.displayName },
          receiver: { userId: FRIEND_TWO.userId, displayName: FRIEND_TWO.displayName },
        }),
      });
      socket.fire(FRIENDS_EVENTS.REQUEST_NEW, { request: { id: 'broken' } });
    });
    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBe(unchanged);
  });

  it('removes a friend from the cache only for a valid friend removed event', () => {
    const overview = createOverview();
    queryClient.setQueryData(FRIENDS_QUERY_KEY, overview);
    renderBridge(queryClient);
    const socket = startSession();

    act(() => {
      socket.fire(FRIENDS_EVENTS.FRIEND_REMOVED, { friendId: FRIEND_ONE.userId });
    });

    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toEqual({
      ...overview,
      friends: [FRIEND_TWO],
    });

    const unchanged = queryClient.getQueryData(FRIENDS_QUERY_KEY);
    act(() => {
      socket.fire(FRIENDS_EVENTS.FRIEND_REMOVED, { friendId: 'unknown-user' });
      socket.fire(FRIENDS_EVENTS.FRIEND_REMOVED, { friendId: '' });
      socket.fire(FRIENDS_EVENTS.FRIEND_REMOVED, { friendId: FRIEND_TWO.userId, extra: true });
    });
    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBe(unchanged);
  });

  it('invalidates the friends query on accepted request updates but not on declined ones', () => {
    const incomingRequest = createRequest({
      id: 'incoming-accept',
      sender: { userId: FRIEND_ONE.userId, displayName: FRIEND_ONE.displayName },
      receiver: { userId: USER_ID, displayName: 'Me' },
    });
    queryClient.setQueryData<FriendsOverview>(FRIENDS_QUERY_KEY, createOverview());
    renderBridge(queryClient);
    const socket = startSession();

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, {
        request: { ...incomingRequest, status: 'ACCEPTED' },
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });

    invalidateSpy.mockClear();
    act(() => {
      socket.fire(FRIENDS_EVENTS.REQUEST_UPDATED, {
        request: { ...incomingRequest, status: 'DECLINED' },
      });
    });
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('refetches the friends query after a reconnect, but not on the first connect', () => {
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries');
    renderBridge(queryClient);
    const socket = startSession();

    expect(invalidateQueries).not.toHaveBeenCalled();

    act(() => {
      socket.fire('disconnect');
      socket.fire('connect');
    });

    expect(invalidateQueries).toHaveBeenCalledTimes(1);
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });
  });

  it('clears the previous user friends cache on user switch or logout', () => {
    queryClient.setQueryData(FRIENDS_QUERY_KEY, createOverview());
    const { rerender } = renderBridge(queryClient);
    startSession();

    rerender(
      <QueryClientProvider client={queryClient}>
        <FriendsRealtimeBridge />
      </QueryClientProvider>,
    );
    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBeDefined();

    authState.user = { ...TEST_USER, id: 'user-2', displayName: 'Bob' };
    rerender(
      <QueryClientProvider client={queryClient}>
        <FriendsRealtimeBridge />
      </QueryClientProvider>,
    );

    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBeUndefined();

    queryClient.setQueryData(FRIENDS_QUERY_KEY, createOverview());
    authState.status = 'guest';
    authState.user = null;
    rerender(
      <QueryClientProvider client={queryClient}>
        <FriendsRealtimeBridge />
      </QueryClientProvider>,
    );

    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBeUndefined();
  });

  it('unsubscribes from all friends events on unmount', () => {
    queryClient.setQueryData(FRIENDS_QUERY_KEY, createOverview());
    const { unmount } = renderBridge(queryClient);
    const socket = startSession();

    expect(socket.listenerCount(FRIENDS_EVENTS.PRESENCE_UPDATED)).toBe(1);
    expect(socket.listenerCount(FRIENDS_EVENTS.REQUEST_NEW)).toBe(1);
    expect(socket.listenerCount(FRIENDS_EVENTS.REQUEST_UPDATED)).toBe(1);
    expect(socket.listenerCount(FRIENDS_EVENTS.FRIEND_REMOVED)).toBe(1);

    unmount();

    expect(socket.listenerCount(FRIENDS_EVENTS.PRESENCE_UPDATED)).toBe(0);
    expect(socket.listenerCount(FRIENDS_EVENTS.REQUEST_NEW)).toBe(0);
    expect(socket.listenerCount(FRIENDS_EVENTS.REQUEST_UPDATED)).toBe(0);
    expect(socket.listenerCount(FRIENDS_EVENTS.FRIEND_REMOVED)).toBe(0);
  });

  it('does not process friends requests while logged out', () => {
    const overview = createOverview();
    queryClient.setQueryData(FRIENDS_QUERY_KEY, overview);
    authState.status = 'guest';
    authState.user = null;
    renderBridge(queryClient);

    act(() => {
      socketSessionManager.setSession(TEST_TOKENS.accessToken, 'stale-session');
      sockets[0].fire(FRIENDS_EVENTS.REQUEST_NEW, { request: createRequest() });
      sockets[0].fire(FRIENDS_EVENTS.REQUEST_UPDATED, { request: createRequest({ status: 'ACCEPTED' }) });
    });

    expect(queryClient.getQueryData(FRIENDS_QUERY_KEY)).toBe(overview);
  });
});
