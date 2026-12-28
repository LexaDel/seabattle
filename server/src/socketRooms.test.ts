import type { Socket } from 'socket.io';

import { ERROR_CODES } from '@seabattle/game-protocol';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RoomService } from './services/room/room.service.js';

import { registerRoomSocketHandlers } from './socketRooms.js';
import { ApiError } from './utils/ApiError.js';

const createView = (overrides: Partial<Record<string, unknown>> = {}) => ({
  roomCode: 'ABC23456',
  status: 'PENDING',
  players: [{ id: 'user-1', displayName: 'Host', ready: false, connected: true }],
  winnerId: null,
  startedAt: null,
  finishedAt: null,
  expiresAt: null,
  ...overrides,
});

const VALID_PLACEMENT_PAYLOAD = {
  roomCode: 'ABC23456',
  ships: [
    { id: 9, x: 0, y: 0, orientation: 'horizontal' },
    { id: 7, x: 5, y: 0, orientation: 'horizontal' },
    { id: 8, x: 0, y: 2, orientation: 'horizontal' },
    { id: 4, x: 5, y: 2, orientation: 'horizontal' },
    { id: 5, x: 8, y: 2, orientation: 'horizontal' },
    { id: 6, x: 0, y: 4, orientation: 'vertical' },
    { id: 0, x: 3, y: 5, orientation: 'horizontal' },
    { id: 1, x: 6, y: 6, orientation: 'horizontal' },
    { id: 2, x: 9, y: 9, orientation: 'horizontal' },
    { id: 3, x: 3, y: 9, orientation: 'horizontal' },
  ],
};

type Handler = (...args: never[]) => Promise<void>;

describe('room socket handlers', () => {
  let handlers: Map<string, Handler>;
  let socket: Socket;
  let io: { to: ReturnType<typeof vi.fn> };
  let ioEmit: ReturnType<typeof vi.fn>;
  let socketEmit: ReturnType<typeof vi.fn>;
  let roomService: {
    createRoom: ReturnType<typeof vi.fn>;
    joinRoom: ReturnType<typeof vi.fn>;
    setReady: ReturnType<typeof vi.fn>;
    startRoom: ReturnType<typeof vi.fn>;
    submitPlacement: ReturnType<typeof vi.fn>;
    leaveRoom: ReturnType<typeof vi.fn>;
    reconnectRoom: ReturnType<typeof vi.fn>;
    surrenderRoom: ReturnType<typeof vi.fn>;
    takeShot: ReturnType<typeof vi.fn>;
    disconnectSocket: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    handlers = new Map();
    ioEmit = vi.fn();
    socketEmit = vi.fn();
    io = { to: vi.fn(() => ({ emit: ioEmit })) };
    socket = {
      id: 'socket-1',
      data: { userId: 'user-1' },
      on: vi.fn((event: string, handler: Handler) => {
        handlers.set(event, handler);
      }),
      join: vi.fn().mockResolvedValue(undefined),
      leave: vi.fn().mockResolvedValue(undefined),
      emit: socketEmit,
    } as unknown as Socket;
    roomService = {
      createRoom: vi.fn().mockResolvedValue(createView()),
      joinRoom: vi.fn().mockResolvedValue(createView()),
      setReady: vi.fn().mockResolvedValue(createView({ players: [{ id: 'user-1', ready: true }] })),
      startRoom: vi.fn().mockResolvedValue(createView({ status: 'IN_PROGRESS' })),
      submitPlacement: vi.fn().mockResolvedValue(
        createView({
          placement: { deadline: '2026-01-01T00:02:00.000Z', readyPlayerIds: ['user-1'] },
        }),
      ),
      leaveRoom: vi.fn().mockResolvedValue({ closed: false, view: createView() }),
      reconnectRoom: vi.fn().mockResolvedValue(createView()),
      surrenderRoom: vi.fn().mockResolvedValue(createView({ status: 'FORFEITED' })),
      takeShot: vi.fn().mockResolvedValue({
        cell: { x: 0, y: 0, state: 'miss' },
        message: 'Промахнулся',
        view: {
          game: { roomCode: 'ABC23456', currentTurnUserId: 'user-2' },
          ownField: { size: 10, rows: [] },
          enemyField: { size: 10, rows: [] },
        },
      }),
      disconnectSocket: vi.fn().mockReturnValue(null),
    };

    registerRoomSocketHandlers(io as never, socket, roomService as unknown as RoomService);
  });

  it('creates a room and broadcasts its state', async () => {
    const ack = vi.fn();

    await handlers.get('room:create')!(ack as never);

    expect(socket.join).toHaveBeenCalledWith('ABC23456');
    expect(io.to).toHaveBeenCalledWith('ABC23456');
    expect(ioEmit).toHaveBeenCalledWith('room:state', expect.objectContaining({ roomCode: 'ABC23456' }));
    expect(ack).toHaveBeenCalledWith({ success: true, data: expect.objectContaining({ roomCode: 'ABC23456' }) });
  });

  it('joins a room', async () => {
    const ack = vi.fn();

    await handlers.get('room:join')!({ roomCode: 'ABC23456' } as never, ack as never);

    expect(roomService.joinRoom).toHaveBeenCalledWith('ABC23456', 'user-1', 'socket-1');
    expect(socket.join).toHaveBeenCalledWith('ABC23456');
    expect(ack).toHaveBeenCalledWith({ success: true, data: expect.any(Object) });
  });

  it('handles ready and start events', async () => {
    await handlers.get('room:ready')!({ roomCode: 'ABC23456', ready: true } as never, vi.fn() as never);
    await handlers.get('room:start')!({ roomCode: 'ABC23456' } as never, vi.fn() as never);

    expect(roomService.setReady).toHaveBeenCalledWith('ABC23456', 'user-1', true);
    expect(roomService.startRoom).toHaveBeenCalledWith('ABC23456', 'user-1');
    expect(ioEmit).toHaveBeenCalledWith('room:state', expect.objectContaining({ status: 'IN_PROGRESS' }));
  });

  it('submits placement with an acknowledgement and broadcasts the room state', async () => {
    const ack = vi.fn();

    await handlers.get('room:placement')!(VALID_PLACEMENT_PAYLOAD as never, ack as never);

    expect(roomService.submitPlacement).toHaveBeenCalledWith('ABC23456', 'user-1', VALID_PLACEMENT_PAYLOAD);
    expect(io.to).toHaveBeenCalledWith('ABC23456');
    expect(ioEmit).toHaveBeenCalledWith(
      'room:state',
      expect.objectContaining({
        placement: expect.objectContaining({ readyPlayerIds: ['user-1'] }),
      }),
    );
    expect(ack).toHaveBeenCalledWith({ success: true, data: expect.any(Object) });
  });

  it('validates the placement payload before submitting it', async () => {
    const ack = vi.fn();

    await handlers.get('room:placement')!({ roomCode: 'ABC23456', ships: [] } as never, ack as never);

    expect(roomService.submitPlacement).not.toHaveBeenCalled();
    expect(ioEmit).not.toHaveBeenCalledWith('room:state', expect.anything());
    expect(ack).toHaveBeenCalledWith({
      success: false,
      message: 'Fleet must contain exactly 10 ships',
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  });

  it('does not broadcast room state when placement submission fails', async () => {
    const ack = vi.fn();
    roomService.submitPlacement.mockRejectedValue(new Error('Placement has already been submitted'));

    await handlers.get('room:placement')!(VALID_PLACEMENT_PAYLOAD as never, ack as never);

    expect(ioEmit).not.toHaveBeenCalledWith('room:state', expect.anything());
    expect(ack).toHaveBeenCalledWith({
      success: false,
      message: 'Placement has already been submitted',
      code: ERROR_CODES.INTERNAL_ERROR,
    });
  });

  it('handles a shot and returns the per-player view', async () => {
    const ack = vi.fn();

    await handlers.get('game:shot')!({ roomCode: 'ABC23456', x: 0, y: 0 } as never, ack as never);

    expect(roomService.takeShot).toHaveBeenCalledWith('ABC23456', 'user-1', { x: 0, y: 0 });
    expect(ioEmit).not.toHaveBeenCalledWith('game:state', expect.anything());
    expect(ack).toHaveBeenCalledWith({
      success: true,
      data: expect.objectContaining({
        cell: { x: 0, y: 0, state: 'miss' },
        view: expect.objectContaining({ game: expect.objectContaining({ currentTurnUserId: 'user-2' }) }),
      }),
    });
  });

  it('joins the personal room used for private game views', () => {
    expect(socket.join).toHaveBeenCalledWith('user:user-1');
  });

  it('validates shot coordinates', async () => {
    await handlers.get('game:shot')!({ roomCode: 'ABC23456' } as never);
    expect(socketEmit).toHaveBeenCalledWith('room:error', {
      message: 'Coordinates are required',
      code: ERROR_CODES.VALIDATION_ERROR,
    });

    await handlers.get('game:shot')!({ roomCode: 'ABC23456', x: '0', y: 0 } as never);
    expect(socketEmit).toHaveBeenCalledWith('room:error', {
      message: 'Coordinates must be numbers',
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  });

  it('handles leaving a room without closing it', async () => {
    const ack = vi.fn();

    await handlers.get('room:leave')!({ roomCode: 'ABC23456' } as never, ack as never);

    expect(socket.leave).toHaveBeenCalledWith('ABC23456');
    expect(ioEmit).toHaveBeenCalledWith('room:state', expect.any(Object));
    expect(ack).toHaveBeenCalledWith({ success: true, data: { closed: false, view: expect.any(Object) } });
  });

  it('closes a room when the host leaves', async () => {
    roomService.leaveRoom.mockResolvedValue({ closed: true, roomCode: 'ABC23456' });

    await handlers.get('room:leave')!({ roomCode: 'ABC23456' } as never, vi.fn() as never);

    expect(ioEmit).toHaveBeenCalledWith('room:closed', { roomCode: 'ABC23456', reason: 'Host left the room' });
  });

  it('reconnects a socket to its room', async () => {
    await handlers.get('room:reconnect')!({ roomCode: 'ABC23456' } as never, vi.fn() as never);

    expect(roomService.reconnectRoom).toHaveBeenCalledWith('ABC23456', 'user-1', 'socket-1');
    expect(socket.join).toHaveBeenCalledWith('ABC23456');
  });

  it('surrenders a game', async () => {
    await handlers.get('room:surrender')!({ roomCode: 'ABC23456' } as never, vi.fn() as never);

    expect(roomService.surrenderRoom).toHaveBeenCalledWith('ABC23456', 'user-1');
    expect(ioEmit).toHaveBeenCalledWith('room:state', expect.objectContaining({ status: 'FORFEITED' }));
  });

  it('broadcasts connection changes on disconnect', async () => {
    roomService.disconnectSocket.mockReturnValue({ roomCode: 'ABC23456', view: createView() });

    await handlers.get('disconnect')!();

    expect(ioEmit).toHaveBeenCalledWith('room:state', expect.any(Object));
  });

  it('returns service errors through acknowledgement', async () => {
    const ack = vi.fn();
    roomService.joinRoom.mockRejectedValue(new Error('Room is full'));

    await handlers.get('room:join')!({ roomCode: 'ABC23456' } as never, ack as never);

    expect(ack).toHaveBeenCalledWith({
      success: false,
      message: 'Room is full',
      code: ERROR_CODES.INTERNAL_ERROR,
    });
  });

  it('preserves the stable ApiError code through acknowledgement', async () => {
    const ack = vi.fn();
    roomService.joinRoom.mockRejectedValue(new ApiError('Room is full', 409));

    await handlers.get('room:join')!({ roomCode: 'ABC23456' } as never, ack as never);

    expect(ack).toHaveBeenCalledWith({
      success: false,
      message: 'Room is full',
      code: ERROR_CODES.CONFLICT,
    });
  });

  it('emits validation errors when no acknowledgement is provided', async () => {
    await handlers.get('room:join')!({} as never);

    expect(socketEmit).toHaveBeenCalledWith('room:error', {
      message: 'Room code is required',
      code: ERROR_CODES.VALIDATION_ERROR,
    });

    await handlers.get('room:join')!({ roomCode: 42 } as never);
    expect(socketEmit).toHaveBeenCalledWith('room:error', {
      message: 'Room code is required',
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  });

  it('validates the ready flag', async () => {
    await handlers.get('room:ready')!({ roomCode: 'ABC23456' } as never);
    expect(socketEmit).toHaveBeenCalledWith('room:error', {
      message: 'Ready flag is required',
      code: ERROR_CODES.VALIDATION_ERROR,
    });

    await handlers.get('room:ready')!({ roomCode: 'ABC23456', ready: 'yes' } as never);
    expect(socketEmit).toHaveBeenCalledWith('room:error', {
      message: 'Ready flag must be a boolean',
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  });

  it('handles non-Error failures without acknowledgement', async () => {
    roomService.createRoom.mockRejectedValue('failure');

    await handlers.get('room:create')!(undefined as never);

    expect(socketEmit).toHaveBeenCalledWith('room:error', {
      message: 'Unexpected room error',
      code: ERROR_CODES.INTERNAL_ERROR,
    });
  });
});
