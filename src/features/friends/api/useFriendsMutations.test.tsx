import type { FC, ReactNode } from 'react';

import { TEST_TOKENS, seedAuthTokens } from '@/test/authTestUtils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendRequestView, FriendshipView } from '../model';

import { FRIENDS_QUERY_KEY } from '../model';
import {
  acceptFriendRequest,
  declineFriendRequest,
  removeFriend,
  sendFriendRequest,
  setPresenceMode,
} from './friendsApi';
import { useAcceptFriendRequestMutation } from './useAcceptFriendRequestMutation';
import { useDeclineFriendRequestMutation } from './useDeclineFriendRequestMutation';
import { useRemoveFriendMutation } from './useRemoveFriendMutation';
import { useSendFriendRequestMutation } from './useSendFriendRequestMutation';
import { useSetPresenceModeMutation } from './useSetPresenceModeMutation';

vi.mock('./friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const REQUEST: FriendRequestView = {
  id: 'request-1',
  sender: { userId: 'user-1', displayName: 'Alice' },
  receiver: { userId: 'user-2', displayName: 'Bob' },
  status: 'PENDING',
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
  respondedAt: null,
};

const FRIENDSHIP: FriendshipView = {
  id: 'friendship-1',
  userId: 'user-2',
  displayName: 'Bob',
  createdAt: '2026-12-28T10:00:00.000Z',
};

describe('friends mutations', () => {
  let queryClient: QueryClient;

  const wrapper: FC<{ children: ReactNode }> = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    vi.resetAllMocks();
    seedAuthTokens(TEST_TOKENS);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.mocked(sendFriendRequest).mockResolvedValue({ request: REQUEST });
    vi.mocked(acceptFriendRequest).mockResolvedValue({ friendship: FRIENDSHIP });
    vi.mocked(declineFriendRequest).mockResolvedValue({ request: { ...REQUEST, status: 'DECLINED' } });
    vi.mocked(removeFriend).mockResolvedValue(undefined);
    vi.mocked(setPresenceMode).mockResolvedValue({ mode: 'INVISIBLE' });
  });

  it('sends a friend request and invalidates the friends query', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useSendFriendRequestMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ displayName: 'Bob' })).resolves.toEqual({ request: REQUEST });
    });

    expect(sendFriendRequest).toHaveBeenCalledWith(TEST_TOKENS.accessToken, { displayName: 'Bob' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });
  });

  it('accepts a friend request and invalidates the friends query', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useAcceptFriendRequestMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync('request-1')).resolves.toEqual({ friendship: FRIENDSHIP });
    });

    expect(acceptFriendRequest).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'request-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });
  });

  it('declines a friend request and invalidates the friends query', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useDeclineFriendRequestMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync('request-1')).resolves.toMatchObject({
        request: { status: 'DECLINED' },
      });
    });

    expect(declineFriendRequest).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'request-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });
  });

  it('removes a friend and invalidates the friends query', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useRemoveFriendMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync('friend-1')).resolves.toBeUndefined();
    });

    expect(removeFriend).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'friend-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });
  });

  it('removes only the deleted friend from cached overview after 204', async () => {
    queryClient.setQueryData(FRIENDS_QUERY_KEY, {
      friends: [
        { userId: 'friend-1', displayName: 'Bob', online: true },
        { userId: 'friend-2', displayName: 'Carol', online: false },
      ],
      incoming: [],
      outgoing: [],
    });
    const { result } = renderHook(() => useRemoveFriendMutation(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync('friend-1');
    });

    const cached = queryClient.getQueryData<{ friends: { userId: string }[] }>(FRIENDS_QUERY_KEY);
    expect(cached?.friends.map((friend) => friend.userId)).toEqual(['friend-2']);
  });

  it('does not remove friend from cached overview when remove fails', async () => {
    queryClient.setQueryData(FRIENDS_QUERY_KEY, {
      friends: [{ userId: 'friend-1', displayName: 'Bob', online: true }],
      incoming: [],
      outgoing: [],
    });
    vi.mocked(removeFriend).mockRejectedValue(new Error('network'));
    const { result } = renderHook(() => useRemoveFriendMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync('friend-1')).rejects.toThrow('network');
    });

    const cached = queryClient.getQueryData<{ friends: { userId: string }[] }>(FRIENDS_QUERY_KEY);
    expect(cached?.friends.map((friend) => friend.userId)).toEqual(['friend-1']);
  });

  it('updates the presence mode and invalidates the friends query', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useSetPresenceModeMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync('INVISIBLE')).resolves.toEqual({ mode: 'INVISIBLE' });
    });

    expect(setPresenceMode).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'INVISIBLE');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FRIENDS_QUERY_KEY });
  });

  it('does not invalidate the friends query when a mutation fails', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    vi.mocked(removeFriend).mockRejectedValue(new Error('network'));
    const { result } = renderHook(() => useRemoveFriendMutation(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync('friend-1')).rejects.toThrow('network');
    });

    expect(invalidate).not.toHaveBeenCalled();
  });
});
