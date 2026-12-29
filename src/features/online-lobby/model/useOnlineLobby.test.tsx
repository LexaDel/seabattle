import { socketSessionManager } from '@/shared/api';
import { QueryTestProvider, createDeferred, seedAuthTokens, TEST_TOKENS, TEST_USER } from '@/test/authTestUtils';
import { createPlayerGameView, createRoomView, LOBBY_GUEST, LOBBY_HOST } from '@/test/onlineLobbyTestUtils';
import { GAME_EVENTS, ROOM_EVENTS } from '@seabattle/game-protocol';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { StrictMode, useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../../auth/model/types';

import { OnlineLobbyRealtimeBridge } from './OnlineLobbyRealtimeBridge';
import { useOnlineLobbyStore } from './onlineLobbyStore';
import { loadRoomCode, saveRoomCode } from './restoreRoomStorage';
import { useOnlineLobby } from './useOnlineLobby';

const socketApi = vi.hoisted(() => ({
  createSocket: vi.fn(),
  emitWithAck: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: null as AuthUser | null,
}));

vi.mock('../../../shared/api/socket', () => socketApi);
vi.mock('../../auth/model/useAuth', () => ({ useAuth: () => ({ user: authState.user }) }));

type Handler = (payload?: unknown) => void;

class FakeSocket {
  private readonly handlers = new Map<string, Handler[]>();
  readonly connect = vi.fn(() => {
    this.fire('connect');
  });
  readonly disconnect = vi.fn();
  readonly off = vi.fn((event: string, handler: Handler) => {
    this.handlers.set(
      event,
      (this.handlers.get(event) ?? []).filter((current) => current !== handler),
    );
  });
  readonly removeAllListeners = vi.fn(() => {
    this.handlers.clear();
  });

  on(event: string, handler: Handler): this {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    return this;
  }

  fire(event: string, payload?: unknown): void {
    for (const handler of Array.from(this.handlers.get(event) ?? [])) {
      handler(payload);
    }
  }

  listenerCount(event: string): number {
    return this.handlers.get(event)?.length ?? 0;
  }
}

function SessionSync({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    socketSessionManager.setSession(
      authState.user === null ? null : TEST_TOKENS.accessToken,
      authState.user?.id ?? null,
    );
  }, []);

  return (
    <>
      <OnlineLobbyRealtimeBridge />
      {children}
    </>
  );
}

function renderLobby(strict = false) {
  return renderHook(() => useOnlineLobby(), {
    wrapper: ({ children }) =>
      strict ? (
        <StrictMode>
          <QueryTestProvider>
            <SessionSync>{children}</SessionSync>
          </QueryTestProvider>
        </StrictMode>
      ) : (
        <QueryTestProvider>
          <SessionSync>{children}</SessionSync>
        </QueryTestProvider>
      ),
  });
}

function LobbyRouteConsumer() {
  const lobby = useOnlineLobby();

  return <span data-testid="lobby-route-room">{lobby.room?.roomCode ?? 'none'}</span>;
}

describe('useOnlineLobby', () => {
  let socket: FakeSocket;

  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    useOnlineLobbyStore.getState().reset();
    seedAuthTokens();
    authState.user = TEST_USER;
    socket = new FakeSocket();
    socketApi.createSocket.mockReturnValue(socket);
  });

  it('requires an authenticated session', async () => {
    authState.user = null;
    const { result } = renderLobby();

    expect(result.current.connectionStatus).toBe('error');
    expect(result.current.error).toBe('online.error.loginRequired');
    expect(socketApi.createSocket).not.toHaveBeenCalled();
    expect(await result.current.createRoom()).toBe(false);
  });

  it('handles room state and room error events', () => {
    const { result } = renderLobby();
    const view = createRoomView();

    act(() => {
      socket.fire(ROOM_EVENTS.STATE, view);
    });

    expect(result.current.room).toEqual(view);

    act(() => {
      socket.fire(ROOM_EVENTS.ERROR, { message: 'Room is full' });
    });

    expect(result.current.error).toBe('online.error.roomFull');
  });

  it('tracks a pending action and ignores a duplicate request', async () => {
    const { result } = renderLobby();
    const deferred = createDeferred<ReturnType<typeof createRoomView>>();
    socketApi.emitWithAck.mockReturnValue(deferred.promise);
    let first!: Promise<boolean>;

    act(() => {
      first = result.current.createRoom();
    });

    expect(result.current.pendingAction).toBe('create');
    expect(await result.current.createRoom()).toBe(false);

    deferred.resolve(createRoomView());

    await act(async () => {
      expect(await first).toBe(true);
    });
    expect(result.current.pendingAction).toBeNull();
  });

  it('offers and restores a room from sessionStorage after a reload', async () => {
    saveRoomCode('ABC23456');
    const view = createRoomView();
    socketApi.emitWithAck.mockResolvedValue(view);
    const { result } = renderLobby();

    expect(result.current.restoreCode).toBe('ABC23456');
    expect(result.current.room).toBeNull();

    await act(async () => {
      expect(await result.current.reconnectRoom()).toBe(true);
    });

    expect(socketApi.emitWithAck).toHaveBeenCalledWith(socket, ROOM_EVENTS.RECONNECT, {
      roomCode: 'ABC23456',
    });
    expect(result.current.room).toEqual(view);

    act(() => {
      result.current.dismissRestore();
    });

    expect(result.current.restoreCode).toBeNull();
    expect(loadRoomCode()).toBeNull();
  });

  it('clears restore code when reconnect fails', async () => {
    saveRoomCode('ABC23456');
    socketApi.emitWithAck.mockRejectedValue(new Error('Room not found'));
    const { result } = renderLobby();

    expect(result.current.restoreCode).toBe('ABC23456');

    await act(async () => {
      expect(await result.current.reconnectRoom()).toBe(false);
    });

    expect(result.current.restoreCode).toBeNull();
    expect(loadRoomCode()).toBeNull();
    expect(result.current.error).toBe('online.error.roomNotFound');
  });

  it('connects and creates a room', async () => {
    const view = createRoomView();
    socketApi.emitWithAck.mockResolvedValue(view);
    const { result } = renderLobby();

    expect(result.current.connectionStatus).toBe('online');
    expect(socketApi.createSocket).toHaveBeenCalledWith(TEST_TOKENS.accessToken);

    await act(async () => {
      expect(await result.current.createRoom()).toBe(true);
    });

    expect(socketApi.emitWithAck).toHaveBeenCalledWith(socket, ROOM_EVENTS.CREATE, undefined);
    expect(result.current.room).toEqual(view);
  });

  it('validates and joins a room by code', async () => {
    const { result } = renderLobby();

    await act(async () => {
      expect(await result.current.joinRoom('bad')).toBe(false);
    });

    expect(result.current.error).toBe('online.error.invalidRoomCode');
    expect(socketApi.emitWithAck).not.toHaveBeenCalled();

    const view = createRoomView({ players: [LOBBY_HOST, LOBBY_GUEST] });
    socketApi.emitWithAck.mockResolvedValue(view);

    await act(async () => {
      expect(await result.current.joinRoom('abc23456')).toBe(true);
    });

    expect(socketApi.emitWithAck).toHaveBeenCalledWith(socket, ROOM_EVENTS.JOIN, { roomCode: 'ABC23456' });
    expect(result.current.room).toEqual(view);
  });

  it('sets readiness and starts a game', async () => {
    const { result } = renderLobby();
    const view = createRoomView({ players: [LOBBY_HOST, LOBBY_GUEST] });

    act(() => {
      useOnlineLobbyStore.getState().setRoom(view);
    });
    socketApi.emitWithAck.mockResolvedValue(view);

    await act(async () => {
      expect(await result.current.setReady(true)).toBe(true);
      expect(await result.current.startRoom()).toBe(true);
    });

    expect(socketApi.emitWithAck).toHaveBeenNthCalledWith(1, socket, ROOM_EVENTS.READY, {
      roomCode: 'ABC23456',
      ready: true,
    });
    expect(socketApi.emitWithAck).toHaveBeenNthCalledWith(2, socket, ROOM_EVENTS.START, {
      roomCode: 'ABC23456',
    });
  });

  it('shows server errors and closes a room', async () => {
    const { result } = renderLobby();
    socketApi.emitWithAck.mockRejectedValue(new Error('Room not found'));

    await act(async () => {
      expect(await result.current.joinRoom('ABC23456')).toBe(false);
    });

    expect(result.current.error).toBe('online.error.roomNotFound');

    act(() => {
      useOnlineLobbyStore.getState().setRoom(createRoomView());
      socket.fire(ROOM_EVENTS.CLOSED, { roomCode: 'ABC23456', reason: 'Host left the room' });
    });

    expect(result.current.room).toBeNull();
    expect(result.current.error).toBe('online.error.hostLeft');
  });

  it('reconnects to the current room', async () => {
    renderLobby();
    const view = createRoomView();

    act(() => {
      useOnlineLobbyStore.getState().setRoom(view);
    });
    socketApi.emitWithAck.mockResolvedValue(view);

    act(() => {
      socket.fire('connect');
    });

    await waitFor(() => {
      expect(socketApi.emitWithAck).toHaveBeenCalledWith(socket, ROOM_EVENTS.RECONNECT, {
        roomCode: 'ABC23456',
      });
    });
  });

  it('clears a room when automatic reconnect on connect fails', async () => {
    renderLobby();
    socketApi.emitWithAck.mockRejectedValue(new Error('Room not found'));

    act(() => {
      useOnlineLobbyStore.getState().setRoom(createRoomView());
      socket.fire('connect');
    });

    await waitFor(() => {
      expect(useOnlineLobbyStore.getState().room).toBeNull();
    });
    expect(useOnlineLobbyStore.getState().error).toBe('online.error.roomNotFound');
    expect(loadRoomCode()).toBeNull();
  });

  it('ignores a stale automatic reconnect after the session socket is replaced', async () => {
    renderLobby();
    const deferred = createDeferred<ReturnType<typeof createRoomView>>();
    socketApi.emitWithAck.mockReturnValue(deferred.promise);

    act(() => {
      useOnlineLobbyStore.getState().setRoom(createRoomView());
      socket.fire('connect');
      socketSessionManager.setSession('new-token', 'user-2');
    });

    await act(async () => {
      deferred.resolve(createRoomView());
      await Promise.resolve();
    });

    expect(useOnlineLobbyStore.getState().room).not.toBeNull();
  });

  it('handles a connection error and retries', async () => {
    const { result } = renderLobby();

    act(() => {
      socket.fire('connect_error', new Error('Unauthorized'));
    });

    expect(result.current.connectionStatus).toBe('error');
    expect(result.current.error).toBe('online.error.unauthorized');

    act(() => {
      result.current.retryConnection();
    });

    expect(result.current.connectionStatus).toBe('online');
    expect(socket.connect).toHaveBeenCalledTimes(2);
  });

  it('takes a shot and stores the server game view', async () => {
    const { result } = renderLobby();
    const view = createPlayerGameView();
    socketApi.emitWithAck.mockResolvedValue({ cell: { x: 2, y: 3, state: 'miss' }, message: 'Промахнулся', view });

    act(() => {
      useOnlineLobbyStore.getState().setRoom(createRoomView({ status: 'IN_PROGRESS' }));
    });

    await act(async () => {
      expect(await result.current.takeShot(2, 3)).toBe(true);
    });

    expect(socketApi.emitWithAck).toHaveBeenCalledWith(socket, GAME_EVENTS.SHOT, {
      roomCode: 'ABC23456',
      x: 2,
      y: 3,
    });
    expect(result.current.gameView).toEqual(view);
  });

  it('leaves a room without disconnecting the shared socket on unmount', async () => {
    const { result, unmount } = renderLobby();
    socketApi.emitWithAck.mockResolvedValue({ closed: true, roomCode: 'ABC23456' });

    act(() => {
      useOnlineLobbyStore.getState().setRoom(createRoomView());
    });

    await act(async () => {
      expect(await result.current.leaveRoom()).toBe(true);
    });

    expect(result.current.room).toBeNull();

    unmount();

    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(useOnlineLobbyStore.getState().connectionStatus).toBe('online');
  });

  it('restores placement phase from server state on reconnect without local draft state', async () => {
    saveRoomCode('ABC23456');
    window.sessionStorage.setItem('seabattle.online.placementDraft', '{"should":"not-be-used"}');
    const placementView = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2026-01-01T12:02:00.000Z', readyPlayerIds: ['user-1'] },
    });
    socketApi.emitWithAck.mockResolvedValue(placementView);
    const { result } = renderLobby();

    await act(async () => {
      expect(await result.current.reconnectRoom()).toBe(true);
    });

    expect(result.current.room?.placement).toEqual({
      deadline: '2026-01-01T12:02:00.000Z',
      readyPlayerIds: ['user-1'],
    });
    expect(result.current.room?.status).toBe('PENDING');
    expect(result.current.gameView).toBeNull();
    expect(window.sessionStorage.getItem('seabattle.online.placementDraft')).toBe('{"should":"not-be-used"}');
  });

  it('keeps server placement deadline on socket reconnect', async () => {
    const { result } = renderLobby();
    const initialView = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2026-01-01T12:02:00.000Z', readyPlayerIds: [] },
    });
    const serverView = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2026-01-01T12:02:00.000Z', readyPlayerIds: ['user-2'] },
    });

    act(() => {
      useOnlineLobbyStore.getState().setRoom(initialView);
    });
    socketApi.emitWithAck.mockResolvedValue(serverView);

    act(() => {
      socket.fire('connect');
    });

    await waitFor(() => {
      expect(result.current.room).toEqual(serverView);
    });
    expect(result.current.room?.placement?.deadline).toBe('2026-01-01T12:02:00.000Z');
  });

  it('does not create duplicate sockets or subscriptions in StrictMode', () => {
    const { result } = renderLobby(true);

    expect(result.current.connectionStatus).toBe('online');
    expect(socketApi.createSocket).toHaveBeenCalledTimes(1);
    expect(socket.connect).toHaveBeenCalledTimes(1);
    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(socket.listenerCount(ROOM_EVENTS.STATE)).toBe(1);
    expect(socket.listenerCount(ROOM_EVENTS.CLOSED)).toBe(1);
    expect(socket.listenerCount(ROOM_EVENTS.ERROR)).toBe(1);
    expect(socket.listenerCount(GAME_EVENTS.STATE)).toBe(1);
  });

  it('keeps lobby state and the shared socket when routes change', () => {
    const view = createRoomView();
    const updatedView = createRoomView({ roomCode: 'NEW23456' });
    const { rerender } = render(
      <QueryTestProvider>
        <SessionSync>
          <LobbyRouteConsumer />
        </SessionSync>
      </QueryTestProvider>,
    );

    act(() => {
      socket.fire(ROOM_EVENTS.STATE, view);
    });
    expect(screen.getByTestId('lobby-route-room').textContent).toBe('ABC23456');

    rerender(
      <QueryTestProvider>
        <SessionSync>{null}</SessionSync>
      </QueryTestProvider>,
    );

    expect(socketApi.createSocket).toHaveBeenCalledTimes(1);
    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(useOnlineLobbyStore.getState().room).toEqual(view);

    act(() => {
      socket.fire(ROOM_EVENTS.STATE, updatedView);
    });
    expect(useOnlineLobbyStore.getState().room).toEqual(updatedView);

    rerender(
      <QueryTestProvider>
        <SessionSync>
          <LobbyRouteConsumer />
        </SessionSync>
      </QueryTestProvider>,
    );
    expect(screen.getByTestId('lobby-route-room').textContent).toBe('NEW23456');
  });
});
