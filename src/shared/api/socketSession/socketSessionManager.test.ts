import type { FakeSocket } from '@/test/socketTestUtils';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FakeSocket as FakeSocketClass } from '../../../test/socketTestUtils';
import { socketSessionManager } from './socketSessionManager';

const socketApi = vi.hoisted(() => ({
  createSocket: vi.fn(),
}));

vi.mock('../socket', () => socketApi);

describe('socketSessionManager', () => {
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

  it('creates a single socket for one user and ignores repeated session syncs', () => {
    socketSessionManager.setSession('token-1', 'user-1');
    socketSessionManager.setSession('token-1', 'user-1');

    expect(socketApi.createSocket).toHaveBeenCalledTimes(1);
    expect(socketApi.createSocket).toHaveBeenCalledWith('token-1');
    expect(sockets[0].connect).toHaveBeenCalledTimes(1);
    expect(socketSessionManager.getSnapshot()).toMatchObject({
      socket: sockets[0],
      status: 'online',
      error: null,
    });
  });

  it('updates the access token on the same socket and keeps existing subscriptions', () => {
    const handler = vi.fn();
    const unsubscribe = socketSessionManager.on('room:state', handler);
    socketSessionManager.setSession('token-1', 'user-1');
    const socket = sockets[0];

    socket.fire('room:state', { roomCode: 'ABC23456' });
    expect(handler).toHaveBeenCalledTimes(1);

    socketSessionManager.setSession('token-2', 'user-1');

    expect(socketApi.createSocket).toHaveBeenCalledTimes(1);
    expect(socket.auth).toEqual({ token: 'token-2' });
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(socket.connect).toHaveBeenCalledTimes(2);
    expect(socket.listenerCount('room:state')).toBe(1);
    expect(socketSessionManager.getSnapshot().status).toBe('online');

    socket.fire('room:state', { roomCode: 'DEF34567' });
    expect(handler).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(socket.listenerCount('room:state')).toBe(0);
  });

  it('attaches subscriptions registered before the session before connecting the socket', () => {
    const events: string[] = [];
    const handler = vi.fn(() => events.push('handler'));
    const unsubscribe = socketSessionManager.on('friends:presence:updated', handler);
    socketApi.createSocket.mockImplementation((accessToken: string) => {
      const socket = new FakeSocketClass(accessToken);
      socket.connect.mockImplementation(() => {
        events.push('connect');
        socket.fire('connect');
      });
      sockets.push(socket);
      return socket.asSocket();
    });

    socketSessionManager.setSession('token-1', 'user-1');

    expect(events).toEqual(['connect']);
    expect(sockets[0].listenerCount('friends:presence:updated')).toBe(1);
    sockets[0].fire('friends:presence:updated', { userId: 'friend-1', online: true });
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
    socketSessionManager.setSession('token-2', 'user-2');
    sockets[1].fire('friends:presence:updated', { userId: 'friend-1', online: false });
    expect(handler).toHaveBeenCalledTimes(1);

    const lateHandler = vi.fn();
    const unsubscribeLate = socketSessionManager.on('room:closed', lateHandler);
    expect(sockets[1].listenerCount('room:closed')).toBe(1);
    unsubscribeLate();
    expect(sockets[1].listenerCount('room:closed')).toBe(0);
  });

  it('disposes the old socket, removes its listeners and clears the session on logout', () => {
    const handler = vi.fn();
    const unsubscribe = socketSessionManager.on('room:state', handler);
    socketSessionManager.setSession('token-1', 'user-1');
    const socket = sockets[0];
    expect(socket.listenerCount('room:state')).toBe(1);

    socketSessionManager.setSession(null, null);

    expect(socket.removeAllListeners).toHaveBeenCalledTimes(1);
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(socket.listenerCount('room:state')).toBe(0);
    expect(socketSessionManager.getSnapshot()).toEqual({
      socket: null,
      status: 'connecting',
      error: null,
    });

    socketSessionManager.setSession(null, null);
    expect(socket.removeAllListeners).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('does not reuse the previous user session after a user switch', () => {
    const handler = vi.fn();
    const unsubscribe = socketSessionManager.on('room:state', handler);
    socketSessionManager.setSession('token-a', 'user-a');
    const socketA = sockets[0];

    socketSessionManager.setSession('token-b', 'user-b');
    const socketB = sockets[1];

    expect(socketApi.createSocket).toHaveBeenCalledTimes(2);
    expect(socketApi.createSocket).toHaveBeenNthCalledWith(1, 'token-a');
    expect(socketApi.createSocket).toHaveBeenNthCalledWith(2, 'token-b');
    expect(socketA.removeAllListeners).toHaveBeenCalledTimes(1);
    expect(socketA.disconnect).toHaveBeenCalledTimes(1);
    expect(socketB.connect).toHaveBeenCalledTimes(1);
    expect(socketB.listenerCount('room:state')).toBe(1);
    expect(socketSessionManager.getSnapshot().socket).toBe(socketB);

    socketB.fire('room:state', { roomCode: 'NEW23456' });
    expect(handler).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('tracks connection status transitions, errors and retries', () => {
    socketApi.createSocket.mockImplementation((accessToken: string) => {
      const socket = new FakeSocketClass(accessToken);
      socket.connect.mockImplementation(() => {});
      sockets.push(socket);
      return socket.asSocket();
    });

    socketSessionManager.setSession('token-1', 'user-1');
    const socket = sockets[0];
    expect(socketSessionManager.getSnapshot().status).toBe('connecting');

    socket.fire('connect');
    expect(socketSessionManager.getSnapshot()).toMatchObject({ status: 'online', error: null });

    socket.fire('disconnect');
    expect(socketSessionManager.getSnapshot().status).toBe('connecting');

    const connectionError = new Error('Unauthorized');
    socket.fire('connect_error', connectionError);
    expect(socketSessionManager.getSnapshot()).toMatchObject({ status: 'error', error: connectionError });

    socketSessionManager.retry();
    expect(socketSessionManager.getSnapshot()).toMatchObject({ status: 'connecting', error: null });
    expect(socket.connect).toHaveBeenCalledTimes(2);

    socketSessionManager.setSession(null, null);
    socketSessionManager.retry();
    expect(socket.connect).toHaveBeenCalledTimes(2);
  });

  it('notifies snapshot subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = socketSessionManager.subscribe(listener);

    socketSessionManager.setSession('token-1', 'user-1');
    expect(listener).toHaveBeenCalledTimes(2);

    socketSessionManager.setSession('token-1', 'user-1');
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    socketSessionManager.setSession(null, null);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
