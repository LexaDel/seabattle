import type { Socket } from 'socket.io-client';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSocket, emitWithAck, SOCKET_DEFAULT_ERROR_MESSAGE, SOCKET_TIMEOUT_MESSAGE } from './socket';

const io = vi.hoisted(() => vi.fn());

vi.mock('socket.io-client', () => ({ io }));

describe('socket API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('creates a websocket connection with the access token', () => {
    createSocket('access-token');

    expect(io).toHaveBeenCalledWith('ws://localhost:3001', {
      auth: { token: 'access-token' },
      autoConnect: false,
      transports: ['websocket'],
      reconnection: true,
    });
  });

  it('resolves a successful acknowledgement', async () => {
    const socket = createSocketMock();
    socket.emit.mockImplementation((_event, _payload, callback) => {
      callback(null, { success: true, data: { roomCode: 'ABC23456' } });
    });

    await expect(emitWithAck(socket, 'room:create')).resolves.toEqual({ roomCode: 'ABC23456' });
    expect(socket.timeout).toHaveBeenCalledWith(10_000);
    expect(socket.emit).toHaveBeenCalledWith('room:create', undefined, expect.any(Function));
  });

  it('rejects an acknowledgement error', async () => {
    const socket = createSocketMock();
    socket.emit.mockImplementation((_event, _payload, callback) => {
      callback(null, { success: false, message: 'Room not found' });
    });

    await expect(emitWithAck(socket, 'room:join', { roomCode: 'ABC23456' })).rejects.toThrow('Room not found');
  });

  it('rejects with default message when acknowledgement has no message', async () => {
    const socket = createSocketMock();
    socket.emit.mockImplementation((_event, _payload, callback) => {
      callback(null, { success: false });
    });

    await expect(emitWithAck(socket, 'room:join')).rejects.toThrow(SOCKET_DEFAULT_ERROR_MESSAGE);
  });

  it('rejects an acknowledgement timeout', async () => {
    const socket = createSocketMock();
    socket.emit.mockImplementation((_event, _payload, callback) => {
      callback(new Error('timeout'));
    });

    await expect(emitWithAck(socket, 'room:create')).rejects.toThrow(SOCKET_TIMEOUT_MESSAGE);
  });
});

function createSocketMock() {
  const socket = {
    timeout: vi.fn(),
    emit: vi.fn(),
  };

  socket.timeout.mockReturnValue(socket);

  return socket as unknown as Socket & {
    timeout: ReturnType<typeof vi.fn>;
    emit: ReturnType<typeof vi.fn>;
  };
}
