import type { BattleInviteView } from '@seabattle/game-protocol';

import { SocketRequestError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendView } from './types';

import { cancelBattleInvite } from '../api/cancelBattleInvite';
import { sendBattleInviteToFriend } from '../api/sendBattleInviteToFriend';
import { applyOutgoingBattleInvite } from './battleInvitesCache';
import { FRIENDS_QUERY_KEY } from './friendsCache';
import { useOutgoingBattleInvite } from './useOutgoingBattleInvite';

vi.mock('../api/sendBattleInviteToFriend', () => ({
  sendBattleInviteToFriend: vi.fn(),
}));

vi.mock('../api/cancelBattleInvite', () => ({
  cancelBattleInvite: vi.fn(),
}));

const FRIEND: FriendView = { userId: 'friend-1', displayName: 'Alice', online: true };

function makeInvite(overrides: Partial<BattleInviteView> = {}): BattleInviteView {
  return {
    id: 'inv-1',
    roomCode: 'ROOM0001',
    initiator: { userId: 'me', displayName: 'Me' },
    invitee: { userId: FRIEND.userId, displayName: FRIEND.displayName },
    status: 'PENDING',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    respondedAt: null,
    version: 0,
    ...overrides,
  };
}

describe('useOutgoingBattleInvite', () => {
  let queryClient: QueryClient;

  const renderHookUnderTest = (options: Parameters<typeof useOutgoingBattleInvite>[0] = {}) =>
    renderHook(() => useOutgoingBattleInvite(options), {
      wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
    });

  beforeEach(() => {
    vi.resetAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('sends invite via mutation into cache, prevents concurrent double calls and navigates once on ACCEPTED push', async () => {
    const onOpenOnlineLobby = vi.fn();
    let resolveSend!: (value: BattleInviteView) => void;
    const pendingPromise = new Promise<BattleInviteView>((resolve) => {
      resolveSend = resolve;
    });
    vi.mocked(sendBattleInviteToFriend).mockReturnValueOnce(pendingPromise);

    const { result, rerender } = renderHookUnderTest({ currentUserId: 'me', onOpenOnlineLobby });

    await act(async () => {
      const first = result.current.sendInvite(FRIEND);
      const second = result.current.sendInvite(FRIEND);
      resolveSend(makeInvite());
      await Promise.all([first, second]);
    });

    expect(sendBattleInviteToFriend).toHaveBeenCalledTimes(1);
    expect(result.current.activeInviteUserId).toBe('friend-1');
    expect(result.current.outgoingInvite?.id).toBe('inv-1');
    expect(onOpenOnlineLobby).not.toHaveBeenCalled();

    act(() => {
      applyOutgoingBattleInvite(queryClient, makeInvite({ status: 'ACCEPTED', version: 1 }));
    });
    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);

    rerender();
    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  });

  it('exposes send error with localized key and retries failed send via retryLastAction', async () => {
    vi.mocked(sendBattleInviteToFriend)
      .mockRejectedValueOnce(new SocketRequestError('Friend is offline', ERROR_CODES.FRIEND_OFFLINE))
      .mockResolvedValueOnce(makeInvite());
    queryClient.setQueryData(FRIENDS_QUERY_KEY, { friends: [], incoming: [], outgoing: [] });

    const { result } = renderHookUnderTest({ currentUserId: 'me' });

    await act(async () => {
      await result.current.sendInvite(FRIEND);
    });

    expect(result.current.error).toEqual({ friendUserId: 'friend-1', messageKey: 'friends.error.friendOffline' });
    expect(result.current.activeInviteUserId).toBeNull();
    // Mutation onError invalidates FRIENDS_QUERY_KEY on FRIEND_OFFLINE.
    expect(queryClient.getQueryState(FRIENDS_QUERY_KEY)?.isInvalidated).toBe(true);

    await act(async () => {
      await result.current.retryLastAction();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.activeInviteUserId).toBe('friend-1');

    await act(async () => {
      await result.current.retryLastAction(); // no last action -> no-op
    });
    expect(sendBattleInviteToFriend).toHaveBeenCalledTimes(2);
  });

  it('cancels active invite, handles cancel error and retries cancellation', async () => {
    const sent = makeInvite();
    vi.mocked(sendBattleInviteToFriend).mockResolvedValueOnce(sent);
    vi.mocked(cancelBattleInvite)
      .mockRejectedValueOnce(new SocketRequestError('Too many requests', ERROR_CODES.RATE_LIMITED))
      .mockResolvedValueOnce({ ...sent, status: 'CANCELLED', version: 1 });

    const { result } = renderHookUnderTest({ currentUserId: 'me' });
    await act(async () => {
      await result.current.sendInvite(FRIEND);
    });

    await act(async () => {
      await result.current.cancelActiveInvite();
    });
    expect(result.current.isCancelling).toBe(false);
    expect(result.current.error?.messageKey).toBe('friends.error.rateLimited');

    await act(async () => {
      await result.current.retryLastAction();
    });
    expect(cancelBattleInvite).toHaveBeenCalledTimes(2);
    expect(cancelBattleInvite).toHaveBeenLastCalledWith('inv-1');
    expect(result.current.error).toBeNull();
    expect(result.current.activeInviteUserId).toBeNull();
    expect(result.current.outgoingInvite?.status).toBe('CANCELLED');

    // cancelActiveInvite with no active PENDING is a no-op.
    await act(async () => {
      await result.current.cancelActiveInvite();
    });
    expect(cancelBattleInvite).toHaveBeenCalledTimes(2);
  });

  it('clears activeInviteUserId when authoritative cache receives EXPIRED update', async () => {
    vi.mocked(sendBattleInviteToFriend).mockResolvedValueOnce(makeInvite());

    const { result } = renderHookUnderTest({ currentUserId: 'me' });
    await act(async () => {
      await result.current.sendInvite(FRIEND);
    });
    expect(result.current.activeInviteUserId).toBe('friend-1');

    act(() => {
      applyOutgoingBattleInvite(queryClient, makeInvite({ status: 'EXPIRED', version: 1 }));
    });

    expect(result.current.activeInviteUserId).toBeNull();
    expect(result.current.outgoingInvite?.status).toBe('EXPIRED');
  });

  it('clears activeInviteUserId on local TTL expiry before server push so other friends are unblocked', async () => {
    vi.useFakeTimers();
    try {
      const baseNow = Date.now();
      vi.setSystemTime(baseNow);
      const shortInvite = makeInvite({ expiresAt: new Date(baseNow + 3000).toISOString() });
      vi.mocked(sendBattleInviteToFriend).mockResolvedValueOnce(shortInvite);

      const { result } = renderHookUnderTest({ currentUserId: 'me' });
      await act(async () => {
        await result.current.sendInvite(FRIEND);
      });
      expect(result.current.activeInviteUserId).toBe('friend-1');

      act(() => {
        vi.advanceTimersByTime(3500);
      });

      // Active id cleared locally -> other friends no longer disabled by isOtherActiveInvite
      expect(result.current.activeInviteUserId).toBeNull();
      // Cache stays authoritative until server EXPIRED push
      const cached = queryClient.getQueryData<{ outgoing: Record<string, BattleInviteView> }>(['battle-invites']);
      expect(cached?.outgoing['inv-1']?.status).toBe('PENDING');
    } finally {
      vi.useRealTimers();
    }
  });

  it('breaks createdAt ties by id and blocks concurrent cancelById calls while cancellation is in flight', async () => {
    const createdAt = '2026-12-29T10:00:00.000Z';
    applyOutgoingBattleInvite(queryClient, makeInvite({ id: 'inv-a', createdAt }));
    applyOutgoingBattleInvite(queryClient, makeInvite({ id: 'inv-z', createdAt }));

    let resolveCancel!: (value: BattleInviteView) => void;
    vi.mocked(cancelBattleInvite).mockReturnValueOnce(
      new Promise<BattleInviteView>((resolve) => {
        resolveCancel = resolve;
      }),
    );

    const { result } = renderHookUnderTest({ currentUserId: 'me' });
    expect(result.current.outgoingInvite?.id).toBe('inv-z');

    let firstCancel!: Promise<void>;
    await act(async () => {
      firstCancel = result.current.cancelActiveInvite();
      await result.current.cancelActiveInvite();
    });
    expect(cancelBattleInvite).toHaveBeenCalledTimes(1);
    expect(cancelBattleInvite).toHaveBeenCalledWith('inv-z');

    await act(async () => {
      applyOutgoingBattleInvite(queryClient, makeInvite({ id: 'inv-a', createdAt, status: 'CANCELLED', version: 1 }));
      resolveCancel(makeInvite({ id: 'inv-z', createdAt, status: 'CANCELLED', version: 1 }));
      await firstCancel;
    });
    expect(result.current.activeInviteUserId).toBeNull();
  });

  it('falls back to empty cache when query cache holds non-cache value', () => {
    queryClient.setQueryData(['battle-invites'], { incoming: null });
    const { result } = renderHookUnderTest({ currentUserId: 'me' });
    expect(result.current.outgoingInvite).toBeNull();
    expect(result.current.activeInviteUserId).toBeNull();
  });
});
