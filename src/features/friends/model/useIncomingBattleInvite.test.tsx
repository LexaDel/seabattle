import type { BattleInviteView, RoomView } from '@seabattle/game-protocol';
import type { ReactNode } from 'react';
import type { Socket } from 'socket.io-client';

import { getCurrentLobbyRoom, getCurrentLobbyRestoreCode, storeLobbyRoomView } from '@/features/online-lobby';
import { socketSessionManager, SocketRequestError } from '@/shared/api';
import { ERROR_CODES, INVITE_EVENTS } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useOnlineLobbyStore } from '../../online-lobby/model/onlineLobbyStore';
import { applyIncomingBattleInvite, BATTLE_INVITES_QUERY_KEY, removeIncomingBattleInvite } from './battleInvitesCache';
import { useIncomingBattleInvite } from './useIncomingBattleInvite';

const apiMocks = vi.hoisted(() => ({
  emitWithAck: vi.fn(),
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return { ...actual, emitWithAck: apiMocks.emitWithAck };
});

function makeInvite(
  id: string,
  createdAt: string,
  name = 'Инициатор',
  expiresAt: string = new Date(Date.now() + 60_000).toISOString(),
): BattleInviteView {
  return {
    id,
    roomCode: 'ABCDEFGH',
    initiator: { userId: `user-${id}`, displayName: name },
    invitee: { userId: 'me', displayName: 'Я' },
    status: 'PENDING',
    createdAt,
    expiresAt,
    respondedAt: null,
    version: 0,
  };
}

function makeRoom(): RoomView {
  return {
    roomCode: 'ABCDEFGH',
    status: 'PENDING',
    players: [
      { id: 'host-1', displayName: 'Инициатор', ready: false, connected: true },
      { id: 'me', displayName: 'Я', ready: false, connected: true },
    ],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    game: null,
    placement: null,
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useIncomingBattleInvite', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    apiMocks.emitWithAck.mockReset();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({
      socket: {} as Socket,
      status: 'online',
      error: null,
    });
    useOnlineLobbyStore.getState().reset();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }

  function seed(...invites: BattleInviteView[]): void {
    for (const invite of invites) {
      applyIncomingBattleInvite(queryClient, invite);
    }
  }

  it('picks oldest PENDING incoming invite by createdAt and id, respecting enabled=false', async () => {
    seed(
      makeInvite('inv-b', '2026-12-29T10:00:00.000Z'),
      makeInvite('inv-late', '2026-12-29T10:00:05.000Z'),
      makeInvite('inv-a', '2026-12-29T10:00:00.000Z'),
    );

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useIncomingBattleInvite({ enabled }),
      { wrapper, initialProps: { enabled: true } },
    );

    expect(result.current.invite?.id).toBe('inv-a');

    rerender({ enabled: false });
    expect(result.current.invite).toBeNull();
    await act(async () => {
      await result.current.accept();
      await result.current.decline();
    });
    expect(apiMocks.emitWithAck).not.toHaveBeenCalled();
  });

  it('accepts invite via socket, stores RoomView in lobby store, removes from cache and calls onAccepted', async () => {
    const first = makeInvite('inv-1', '2026-12-29T10:00:00.000Z');
    seed(first, makeInvite('inv-2', '2026-12-29T10:00:10.000Z'));
    const room = makeRoom();
    apiMocks.emitWithAck.mockResolvedValueOnce(room);
    const onAccepted = vi.fn();

    const { result } = renderHook(() => useIncomingBattleInvite({ onAccepted }), { wrapper });

    await act(async () => {
      await result.current.accept();
    });

    expect(apiMocks.emitWithAck).toHaveBeenCalledWith(expect.anything(), INVITE_EVENTS.ACCEPT, { inviteId: 'inv-1' });
    expect(getCurrentLobbyRoom()?.roomCode).toBe('ABCDEFGH');
    expect(getCurrentLobbyRestoreCode()).toBe('ABCDEFGH');
    expect(onAccepted).toHaveBeenCalledWith(room);
    expect(result.current.invite?.id).toBe('inv-2');
    expect(result.current.errorMessageKey).toBeNull();

    const cached = queryClient.getQueryData<{ incoming: Record<string, BattleInviteView> }>(BATTLE_INVITES_QUERY_KEY);
    expect(cached?.incoming['inv-1']).toBeUndefined();
  });

  it('blocks concurrent accept and decline while an action is in flight', async () => {
    seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'));
    const deferred = createDeferred<RoomView>();
    apiMocks.emitWithAck.mockReturnValueOnce(deferred.promise);

    const { result } = renderHook(() => useIncomingBattleInvite(), { wrapper });

    let firstRun!: Promise<void>;
    act(() => {
      firstRun = result.current.accept();
    });
    await waitFor(() => expect(result.current.isAccepting).toBe(true));

    await act(async () => {
      await result.current.accept();
      await result.current.decline();
    });
    expect(apiMocks.emitWithAck).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve(makeRoom());
      await firstRun;
    });
    await waitFor(() => expect(result.current.isAccepting).toBe(false));
  });

  it('shows accept-specific errors without closing modal and does not leak error to next invite', async () => {
    const older = makeInvite('inv-1', '2026-12-29T10:00:00.000Z');
    seed(older);
    apiMocks.emitWithAck
      .mockRejectedValueOnce(new SocketRequestError('Player already has an active game', ERROR_CODES.CONFLICT))
      .mockRejectedValueOnce(new SocketRequestError('Not friends', ERROR_CODES.NOT_FRIENDS));

    const { result } = renderHook(() => useIncomingBattleInvite(), { wrapper });

    await act(async () => {
      await result.current.accept();
    });
    expect(result.current.errorMessageKey).toBe('friends.invite.error.acceptActiveGame');
    expect(result.current.invite?.id).toBe('inv-1');

    await act(async () => {
      seed(makeInvite('inv-earlier', '2026-12-29T09:59:00.000Z'));
    });
    expect(result.current.invite?.id).toBe('inv-earlier');
    expect(result.current.errorMessageKey).toBeNull();

    await act(async () => {
      await result.current.accept();
    });
    // NOT_FRIENDS on accept is terminal: invite is removed from queue, next one becomes active, notice shown
    expect(result.current.invite?.id).toBe('inv-1');
    expect(result.current.errorMessageKey).toBeNull();
    expect(result.current.noticeMessageKey).toBe('friends.invite.error.notFriendsAccept');
  });

  it('exposes queue size and removes expired invites from UI by local TTL timer before server push', () => {
    vi.useFakeTimers();
    try {
      const baseNow = Date.now();
      vi.setSystemTime(baseNow);

      const first = makeInvite(
        'inv-first',
        '2026-12-29T10:00:00.000Z',
        'Первый',
        new Date(baseNow + 3000).toISOString(),
      );
      const second = makeInvite(
        'inv-second',
        '2026-12-29T10:00:10.000Z',
        'Второй',
        new Date(baseNow + 60_000).toISOString(),
      );
      const invalidDate = {
        ...makeInvite('inv-invalid', '2026-12-29T10:00:20.000Z'),
        expiresAt: 'not-a-date',
      };
      seed(first, second, invalidDate);

      const { result } = renderHook(() => useIncomingBattleInvite(), { wrapper });

      expect(result.current.invite?.id).toBe('inv-first');
      expect(result.current.queueSize).toBe(2);

      act(() => {
        vi.advanceTimersByTime(3500);
      });

      expect(result.current.invite?.id).toBe('inv-second');
      expect(result.current.queueSize).toBe(1);
      // Server cache is still PENDING until authoritative invite:updated arrives
      const cached = queryClient.getQueryData<{ incoming: Record<string, BattleInviteView> }>(BATTLE_INVITES_QUERY_KEY);
      expect(cached?.incoming['inv-first']?.status).toBe('PENDING');

      act(() => {
        vi.advanceTimersByTime(60_000);
      });
      expect(result.current.invite).toBeNull();
      expect(result.current.queueSize).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not run TTL timer when disabled or cache has no PENDING entries', () => {
    vi.useFakeTimers();
    try {
      seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'));
      const { result, rerender } = renderHook(
        ({ enabled }: { enabled: boolean }) => useIncomingBattleInvite({ enabled }),
        {
          wrapper,
          initialProps: { enabled: false },
        },
      );
      expect(result.current.invite).toBeNull();
      expect(result.current.queueSize).toBe(0);
      act(() => {
        vi.advanceTimersByTime(10_000);
      });
      rerender({ enabled: true });
      expect(result.current.invite?.id).toBe('inv-1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('removes handled invite on terminal decline error, advances queue and auto-dismisses notice', async () => {
    vi.useFakeTimers();
    try {
      seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'), makeInvite('inv-2', '2026-12-29T10:00:10.000Z'));
      apiMocks.emitWithAck.mockRejectedValueOnce(new SocketRequestError('Expired', ERROR_CODES.INVITE_EXPIRED));

      const { result } = renderHook(() => useIncomingBattleInvite(), { wrapper });

      await act(async () => {
        await result.current.decline();
      });

      expect(result.current.invite?.id).toBe('inv-2');
      expect(result.current.queueSize).toBe(1);
      expect(result.current.noticeMessageKey).toBe('friends.invite.error.expired');
      expect(
        queryClient.getQueryData<{ incoming: Record<string, BattleInviteView> }>(BATTLE_INVITES_QUERY_KEY)?.incoming[
          'inv-1'
        ],
      ).toBeUndefined();

      act(() => {
        vi.advanceTimersByTime(6100);
      });
      expect(result.current.noticeMessageKey).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('removes invite from queue on all terminal accept codes without leaving ghost modal', async () => {
    const codes = [
      ERROR_CODES.INVITE_NOT_PENDING,
      ERROR_CODES.GONE,
      ERROR_CODES.INVITE_ROOM_UNAVAILABLE,
      ERROR_CODES.NOT_FOUND,
    ];

    for (const code of codes) {
      const singleId = `inv-single-${code}`;
      seed(makeInvite(singleId, '2026-12-29T10:00:00.000Z'));
      apiMocks.emitWithAck.mockRejectedValueOnce(new SocketRequestError('gone', code));

      const view = renderHook(() => useIncomingBattleInvite(), { wrapper });
      await act(async () => {
        await view.result.current.accept();
      });

      expect(view.result.current.invite).toBeNull();
      expect(view.result.current.queueSize).toBe(0);
      expect(view.result.current.noticeMessageKey).not.toBeNull();
      view.unmount();
      act(() => {
        queryClient.removeQueries({ queryKey: BATTLE_INVITES_QUERY_KEY });
      });
    }
  });

  it('declines invite via socket, removes it from cache and handles decline errors', async () => {
    const first = makeInvite('inv-1', '2026-12-29T10:00:00.000Z');
    seed(first, makeInvite('inv-2', '2026-12-29T10:00:10.000Z'));
    apiMocks.emitWithAck
      .mockRejectedValueOnce(new SocketRequestError('Too many', ERROR_CODES.RATE_LIMITED))
      .mockResolvedValueOnce({ invite: { ...first, status: 'DECLINED', version: 1 } });

    const { result } = renderHook(() => useIncomingBattleInvite(), { wrapper });

    await act(async () => {
      await result.current.decline();
    });
    expect(result.current.errorMessageKey).toBe('friends.error.rateLimited');
    expect(result.current.invite?.id).toBe('inv-1');

    await act(async () => {
      await result.current.decline();
    });
    expect(apiMocks.emitWithAck).toHaveBeenLastCalledWith(expect.anything(), INVITE_EVENTS.DECLINE, {
      inviteId: 'inv-1',
    });
    expect(result.current.errorMessageKey).toBeNull();
    expect(result.current.invite?.id).toBe('inv-2');
  });

  it('keeps modal pinned to accepting invite even when ACCEPTED push removes it before ack', async () => {
    seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'), makeInvite('inv-2', '2026-12-29T10:00:10.000Z'));
    const deferred = createDeferred<RoomView>();
    apiMocks.emitWithAck.mockReturnValueOnce(deferred.promise);
    const onAccepted = vi.fn();

    const { result } = renderHook(() => useIncomingBattleInvite({ onAccepted }), { wrapper });

    let pendingAccept!: Promise<void>;
    act(() => {
      pendingAccept = result.current.accept();
    });
    await waitFor(() => expect(result.current.isAccepting).toBe(true));
    expect(result.current.invite?.id).toBe('inv-1');

    // Server emits invite:updated ACCEPTED before ack -> cache entry removed while ack is still in flight
    act(() => {
      applyIncomingBattleInvite(queryClient, {
        ...makeInvite('inv-1', '2026-12-29T10:00:00.000Z'),
        status: 'ACCEPTED',
        version: 1,
      });
    });

    expect(result.current.invite?.id).toBe('inv-1');
    expect(result.current.queueSize).toBe(2);
    expect(onAccepted).not.toHaveBeenCalled();
    expect(getCurrentLobbyRoom()).toBeNull();

    await act(async () => {
      deferred.resolve(makeRoom());
      await pendingAccept;
    });

    expect(onAccepted).toHaveBeenCalledTimes(1);
    expect(result.current.invite?.id).toBe('inv-2');
    expect(result.current.queueSize).toBe(1);
    expect(result.current.errorMessageKey).toBeNull();
  });

  it('treats lost ack (NETWORK_ERROR) as success when room:state already joined invite room', async () => {
    const target = makeInvite('inv-1', '2026-12-29T10:00:00.000Z');
    seed(target);
    const onAccepted = vi.fn();

    apiMocks.emitWithAck.mockImplementationOnce(async () => {
      // room:state broadcast arrives via OnlineLobbyRealtimeBridge before the ack packet is lost
      storeLobbyRoomView(makeRoom());
      throw new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR);
    });

    const { result } = renderHook(() => useIncomingBattleInvite({ onAccepted }), { wrapper });

    await act(async () => {
      await result.current.accept();
    });

    expect(onAccepted).toHaveBeenCalledTimes(1);
    expect(onAccepted.mock.calls[0]?.[0].roomCode).toBe('ABCDEFGH');
    expect(result.current.invite).toBeNull();
    expect(result.current.errorMessageKey).toBeNull();
    expect(result.current.noticeMessageKey).toBeNull();
  });

  it('stays on current screen with inline error on NETWORK_ERROR when room was not joined', async () => {
    seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'));
    const onAccepted = vi.fn();
    apiMocks.emitWithAck.mockRejectedValueOnce(new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR));

    const { result } = renderHook(() => useIncomingBattleInvite({ onAccepted }), { wrapper });

    await act(async () => {
      await result.current.accept();
    });

    expect(onAccepted).not.toHaveBeenCalled();
    expect(getCurrentLobbyRoom()).toBeNull();
    expect(result.current.invite?.id).toBe('inv-1');
    expect(result.current.errorMessageKey).toBe('friends.error.network');
  });

  it('closes failed invite without forcing navigation when terminal push removes it during non-terminal ack error', async () => {
    seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'), makeInvite('inv-2', '2026-12-29T10:00:10.000Z'));
    const onAccepted = vi.fn();

    apiMocks.emitWithAck.mockImplementationOnce(async () => {
      removeIncomingBattleInvite(queryClient, 'inv-1');
      throw new SocketRequestError('Player already has an active game', ERROR_CODES.CONFLICT);
    });

    const { result } = renderHook(() => useIncomingBattleInvite({ onAccepted }), { wrapper });

    await act(async () => {
      await result.current.accept();
    });

    expect(onAccepted).not.toHaveBeenCalled();
    expect(result.current.invite?.id).toBe('inv-2');
    expect(result.current.errorMessageKey).toBeNull();
    expect(result.current.noticeMessageKey).toBe('friends.invite.error.acceptActiveGame');
  });

  it('does not store room or navigate after logout (enabled=false) during in-flight accept', async () => {
    seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'));
    const deferred = createDeferred<RoomView>();
    apiMocks.emitWithAck.mockReturnValueOnce(deferred.promise);
    const onAccepted = vi.fn();

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useIncomingBattleInvite({ enabled, onAccepted }),
      { wrapper, initialProps: { enabled: true } },
    );

    let pendingAccept!: Promise<void>;
    act(() => {
      pendingAccept = result.current.accept();
    });
    await waitFor(() => expect(result.current.isAccepting).toBe(true));

    rerender({ enabled: false });
    await act(async () => {
      deferred.resolve(makeRoom());
      await pendingAccept;
    });

    expect(onAccepted).not.toHaveBeenCalled();
    expect(getCurrentLobbyRoom()).toBeNull();
  });

  it('does not navigate after logout (enabled=false) even on recoverable joined-room error path', async () => {
    seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'));
    const deferred = createDeferred<RoomView>();
    apiMocks.emitWithAck.mockReturnValueOnce(deferred.promise);
    const onAccepted = vi.fn();

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useIncomingBattleInvite({ enabled, onAccepted }),
      { wrapper, initialProps: { enabled: true } },
    );

    let pendingAccept!: Promise<void>;
    act(() => {
      pendingAccept = result.current.accept();
    });
    await waitFor(() => expect(result.current.isAccepting).toBe(true));

    storeLobbyRoomView(makeRoom());
    rerender({ enabled: false });
    await act(async () => {
      deferred.reject(new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR));
      await pendingAccept;
    });

    expect(onAccepted).not.toHaveBeenCalled();
    expect(result.current.errorMessageKey).toBeNull();
    expect(result.current.noticeMessageKey).toBeNull();
  });

  it('shows unobtrusive outcome notice after successful own decline without forcing navigation', async () => {
    const first = makeInvite('inv-1', '2026-12-29T10:00:00.000Z', 'Алиса');
    seed(first);
    apiMocks.emitWithAck.mockResolvedValueOnce({ invite: { ...first, status: 'DECLINED', version: 1 } });
    const onAccepted = vi.fn();

    const { result } = renderHook(() => useIncomingBattleInvite({ onAccepted }), { wrapper });

    await act(async () => {
      await result.current.decline();
    });

    expect(result.current.invite).toBeNull();
    expect(result.current.noticeMessageKey).toBe('friends.invite.incoming.outcome.declined');
    expect(result.current.noticeValues).toEqual({ name: 'Алиса' });
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it('reports push CANCELLED / EXPIRED / DECLINED outcomes once, ignores ACCEPTED and foreign invites, deduplicates ack', async () => {
    vi.useFakeTimers();
    const listeners: Array<(payload: unknown) => void> = [];
    const onSpy = vi.spyOn(socketSessionManager, 'on').mockImplementation((event, handler) => {
      if (event === INVITE_EVENTS.UPDATED) {
        listeners.push(handler as (payload: unknown) => void);
      }
      return () => undefined;
    });

    try {
      const a = makeInvite('inv-a', '2026-12-29T10:00:00.000Z', 'Алиса');
      const b = makeInvite('inv-b', '2026-12-29T10:00:10.000Z', 'Борис');
      seed(a, b);

      const onAccepted = vi.fn();
      const { result } = renderHook(() => useIncomingBattleInvite({ onAccepted }), { wrapper });
      const emitUpdate = (invite: BattleInviteView) => {
        act(() => {
          applyIncomingBattleInvite(queryClient, invite);
          for (const listener of listeners) {
            listener({ invite });
          }
        });
      };

      // Non-PENDING / foreign / invalid payloads are ignored
      act(() => {
        for (const listener of listeners) {
          listener({ invite: { ...a, status: 'PENDING', id: 'unknown-id' } });
          listener({ bad: true });
          listener({
            invite: { ...a, id: 'foreign-id', status: 'CANCELLED', invitee: { userId: 'other', displayName: 'Чужой' } },
          });
        }
      });
      expect(result.current.noticeMessageKey).toBeNull();

      // Server CANCELLED push removes first from cache, advances queue and shows non-modal reason
      emitUpdate({ ...a, status: 'CANCELLED', version: 1 });
      expect(result.current.invite?.id).toBe('inv-b');
      expect(result.current.noticeMessageKey).toBe('friends.invite.incoming.outcome.cancelled');
      expect(result.current.noticeValues).toEqual({ name: 'Алиса' });

      // Duplicate CANCELLED push for same id must not restart 6s auto-hide timer
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      act(() => {
        for (const listener of listeners) {
          listener({ invite: { ...a, status: 'CANCELLED', version: 1 } });
        }
      });
      act(() => {
        vi.advanceTimersByTime(2500);
      });
      expect(result.current.noticeMessageKey).toBeNull();

      // ACCEPTED push (accepted in another tab) does not show decline/cancel/expire banner
      emitUpdate({ ...b, status: 'ACCEPTED', version: 1 });
      expect(result.current.invite).toBeNull();
      expect(result.current.noticeMessageKey).toBeNull();
      expect(onAccepted).not.toHaveBeenCalled();

      // Own decline after DECLINED push is deduplicated
      const c = makeInvite('inv-c', '2026-12-29T10:00:20.000Z', 'Виктор');
      act(() => {
        seed(c);
      });
      emitUpdate({ ...c, status: 'DECLINED', version: 1 });
      expect(result.current.noticeMessageKey).toBe('friends.invite.incoming.outcome.declined');
      expect(result.current.noticeValues).toEqual({ name: 'Виктор' });

      // Non-PENDING entries in raw cache are ignored by outcome watcher
      act(() => {
        queryClient.setQueryData(['battle-invites'], {
          incoming: { stale: { ...a, status: 'EXPIRED' } },
          outgoing: {},
        });
      });
      expect(result.current.invite).toBeNull();
    } finally {
      onSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('announces local TTL expiry before server push and deduplicates subsequent EXPIRED push', () => {
    vi.useFakeTimers();
    const listeners: Array<(payload: unknown) => void> = [];
    const onSpy = vi.spyOn(socketSessionManager, 'on').mockImplementation((event, handler) => {
      if (event === INVITE_EVENTS.UPDATED) {
        listeners.push(handler as (payload: unknown) => void);
      }
      return () => undefined;
    });

    try {
      const baseNow = Date.now();
      vi.setSystemTime(baseNow);
      const shortLived = makeInvite(
        'inv-short',
        '2026-12-29T10:00:00.000Z',
        'Тимур',
        new Date(baseNow + 2000).toISOString(),
      );
      seed(shortLived);

      const { result } = renderHook(() => useIncomingBattleInvite(), { wrapper });
      expect(result.current.invite?.id).toBe('inv-short');
      expect(result.current.noticeMessageKey).toBeNull();

      act(() => {
        vi.advanceTimersByTime(2500);
      });

      // Removed from UI by local clock, still PENDING in cache, reason banner visible
      expect(result.current.invite).toBeNull();
      expect(result.current.noticeMessageKey).toBe('friends.invite.incoming.outcome.expired');
      expect(result.current.noticeValues).toEqual({ name: 'Тимур' });

      // Late server EXPIRED push after auto-hide window does not show second banner
      act(() => {
        vi.advanceTimersByTime(6000);
      });
      expect(result.current.noticeMessageKey).toBeNull();

      act(() => {
        applyIncomingBattleInvite(queryClient, { ...shortLived, status: 'EXPIRED', version: 1 });
        for (const listener of listeners) {
          listener({ invite: { ...shortLived, status: 'EXPIRED', version: 1 } });
        }
      });
      expect(result.current.noticeMessageKey).toBeNull();
    } finally {
      onSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('does not show outcome notices when disabled', () => {
    const listeners: Array<(payload: unknown) => void> = [];
    const onSpy = vi.spyOn(socketSessionManager, 'on').mockImplementation((event, handler) => {
      if (event === INVITE_EVENTS.UPDATED) {
        listeners.push(handler as (payload: unknown) => void);
      }
      return () => undefined;
    });

    try {
      const invite = makeInvite('inv-1', '2026-12-29T10:00:00.000Z', 'Алиса');
      seed(invite);
      const { result, rerender } = renderHook(
        ({ enabled }: { enabled: boolean }) => useIncomingBattleInvite({ enabled }),
        { wrapper, initialProps: { enabled: true } },
      );

      rerender({ enabled: false });
      act(() => {
        for (const listener of listeners) {
          listener({ invite: { ...invite, status: 'CANCELLED', version: 1 } });
        }
      });
      expect(result.current.noticeMessageKey).toBeNull();
    } finally {
      onSpy.mockRestore();
    }
  });

  it('maps missing socket to network error', async () => {
    vi.spyOn(socketSessionManager, 'getSnapshot').mockReturnValue({
      socket: null,
      status: 'connecting',
      error: null,
    });
    seed(makeInvite('inv-1', '2026-12-29T10:00:00.000Z'));

    const { result } = renderHook(() => useIncomingBattleInvite(), { wrapper });

    await act(async () => {
      await result.current.accept();
    });
    expect(result.current.errorMessageKey).toBe('friends.error.network');

    await act(async () => {
      await result.current.decline();
    });
    expect(result.current.errorMessageKey).toBe('friends.error.network');
  });
});
