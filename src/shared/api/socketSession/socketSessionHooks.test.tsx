import type { FakeSocket } from '@/test/socketTestUtils';

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FakeSocket as FakeSocketClass } from '../../../test/socketTestUtils';
import { socketSessionManager } from './socketSessionManager';
import { useSocketEvent } from './useSocketEvent';
import { useSocketSession } from './useSocketSession';

const socketApi = vi.hoisted(() => ({
  createSocket: vi.fn(),
}));

vi.mock('../socket', () => socketApi);

describe('socket session hooks', () => {
  let sockets: FakeSocket[];

  beforeEach(() => {
    vi.resetAllMocks();
    socketSessionManager.setSession(null, null);
    sockets = [];
    socketApi.createSocket.mockImplementation((accessToken: string) => {
      const socket = new FakeSocketClass(accessToken);
      sockets.push(socket);
      return socket.asSocket();
    });
  });

  it('exposes the socket status snapshot and retry action', () => {
    const { result, unmount } = renderHook(() => useSocketSession());

    expect(result.current.socket).toBeNull();
    expect(result.current.status).toBe('connecting');

    act(() => {
      socketSessionManager.setSession('token-1', 'user-1');
    });

    expect(result.current.socket).toBe(sockets[0]);
    expect(result.current.status).toBe('online');

    act(() => {
      sockets[0].fire('connect_error', new Error('offline'));
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error?.message).toBe('offline');

    act(() => {
      result.current.retry();
    });

    expect(sockets[0].connect).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('online');

    unmount();
  });

  it('subscribes before connect and always invokes the latest handler once', () => {
    const firstHandler = vi.fn();
    const secondHandler = vi.fn();
    const { rerender, unmount } = renderHook(({ handler }) => useSocketEvent('room:state', handler), {
      initialProps: { handler: firstHandler },
    });

    act(() => {
      socketSessionManager.setSession('token-1', 'user-1');
    });

    expect(sockets[0].listenerCount('room:state')).toBe(1);

    act(() => {
      sockets[0].fire('room:state', { roomCode: 'ABC23456' });
    });

    expect(firstHandler).toHaveBeenCalledWith({ roomCode: 'ABC23456' });
    expect(secondHandler).not.toHaveBeenCalled();

    rerender({ handler: secondHandler });

    act(() => {
      sockets[0].fire('room:state', { roomCode: 'DEF34567' });
    });

    expect(firstHandler).toHaveBeenCalledTimes(1);
    expect(secondHandler).toHaveBeenCalledWith({ roomCode: 'DEF34567' });
    expect(socketApi.createSocket).toHaveBeenCalledTimes(1);
    expect(sockets[0].listenerCount('room:state')).toBe(1);

    unmount();

    expect(sockets[0].listenerCount('room:state')).toBe(0);
  });
});
