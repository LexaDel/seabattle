import type { Server as IoServer, Socket } from 'socket.io';

import type { RoomService } from './services/room.service.js';

import { ApiError } from './utils/ApiError.js';

type RoomAck = (response: { success: boolean; data?: unknown; message?: string }) => void;

export function registerRoomSocketHandlers(io: IoServer, socket: Socket, roomService: RoomService): void {
  const userId = socket.data.userId as string;

  socket.on('room:create', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue ?? payload, async () => {
      const view = await roomService.createRoom(userId, socket.id);
      await socket.join(view.roomCode);
      io.to(view.roomCode).emit('room:state', view);
      return view;
    });
  });

  socket.on('room:join', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const view = await roomService.joinRoom(readRoomCode(payload), userId, socket.id);
      await socket.join(view.roomCode);
      io.to(view.roomCode).emit('room:state', view);
      return view;
    });
  });

  socket.on('room:ready', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const view = await roomService.setReady(readRoomCode(payload), userId, readReady(payload));
      io.to(view.roomCode).emit('room:state', view);
      return view;
    });
  });

  socket.on('room:start', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const view = await roomService.startRoom(readRoomCode(payload), userId);
      io.to(view.roomCode).emit('room:state', view);
      return view;
    });
  });

  socket.on('game:shot', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const result = await roomService.takeShot(readRoomCode(payload), userId, readShotCoordinates(payload));
      io.to(result.game.roomCode).emit('game:state', result.game);
      return result;
    });
  });

  socket.on('room:leave', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const result = await roomService.leaveRoom(readRoomCode(payload), userId, socket.id);
      const roomCode = result.closed ? result.roomCode : result.view.roomCode;
      await socket.leave(roomCode);

      if (result.closed) {
        io.to(roomCode).emit('room:closed', { roomCode, reason: 'Host left the room' });
      } else {
        io.to(roomCode).emit('room:state', result.view);
      }

      return result;
    });
  });

  socket.on('room:reconnect', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const view = await roomService.reconnectRoom(readRoomCode(payload), userId, socket.id);
      await socket.join(view.roomCode);
      io.to(view.roomCode).emit('room:state', view);
      return view;
    });
  });

  socket.on('room:surrender', async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const view = await roomService.surrenderRoom(readRoomCode(payload), userId);
      io.to(view.roomCode).emit('room:state', view);
      return view;
    });
  });

  socket.on('disconnect', () => {
    const result = roomService.disconnectSocket(socket.id);

    if (result) {
      io.to(result.roomCode).emit('room:state', result.view);
    }
  });
}

async function execute(socket: Socket, ackValue: unknown, operation: () => Promise<unknown>): Promise<void> {
  try {
    const result = await operation();

    if (typeof ackValue === 'function') {
      (ackValue as RoomAck)({ success: true, data: result });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected room error';

    if (typeof ackValue === 'function') {
      (ackValue as RoomAck)({ success: false, message });
    } else {
      socket.emit('room:error', { message });
    }
  }
}

function readRoomCode(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null || !('roomCode' in payload)) {
    throw new ApiError('Room code is required', 400);
  }

  const { roomCode } = payload as { roomCode: unknown };

  if (typeof roomCode !== 'string') {
    throw new ApiError('Room code is required', 400);
  }

  return roomCode;
}

function readShotCoordinates(payload: unknown): { x: number; y: number } {
  if (typeof payload !== 'object' || payload === null || !('x' in payload) || !('y' in payload)) {
    throw new ApiError('Coordinates are required', 400);
  }

  const { x, y } = payload as { x: unknown; y: unknown };

  if (typeof x !== 'number' || typeof y !== 'number') {
    throw new ApiError('Coordinates must be numbers', 400);
  }

  return { x, y };
}

function readReady(payload: unknown): boolean {
  if (typeof payload !== 'object' || payload === null || !('ready' in payload)) {
    throw new ApiError('Ready flag is required', 400);
  }

  const { ready } = payload as { ready: unknown };

  if (typeof ready !== 'boolean') {
    throw new ApiError('Ready flag must be a boolean', 400);
  }

  return ready;
}
