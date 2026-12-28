import type { ErrorCode } from '@seabattle/game-protocol';
import type { Server as IoServer, Socket } from 'socket.io';

import {
  ERROR_CODES,
  GAME_EVENTS,
  isErrorCode,
  parsePlacementPayload,
  parseReadyPayload,
  parseRoomCodePayload,
  parseShotPayload,
  ROOM_EVENTS,
  type SocketAck,
  userRoom,
} from '@seabattle/game-protocol';

import type { RoomService } from './services/room/room.service.js';

import { ApiError } from './utils/ApiError.js';

type RoomAck = (response: SocketAck<unknown>) => void;

export function registerRoomSocketHandlers(io: IoServer, socket: Socket, roomService: RoomService): void {
  const userId = socket.data.userId as string;
  void socket.join(userRoom(userId));

  socket.on(ROOM_EVENTS.CREATE, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue ?? payload, async () => {
      const view = await roomService.createRoom(userId, socket.id);
      await socket.join(view.roomCode);
      io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
      return view;
    });
  });

  socket.on(ROOM_EVENTS.JOIN, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const { roomCode } = parseRoomCodePayload(payload);
      const view = await roomService.joinRoom(roomCode, userId, socket.id);
      await socket.join(view.roomCode);
      io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
      return view;
    });
  });

  socket.on(ROOM_EVENTS.READY, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const { roomCode, ready } = parseReadyPayload(payload);
      const view = await roomService.setReady(roomCode, userId, ready);
      io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
      return view;
    });
  });

  socket.on(ROOM_EVENTS.START, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const { roomCode } = parseRoomCodePayload(payload);
      const view = await roomService.startRoom(roomCode, userId);
      io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
      return view;
    });
  });

  socket.on(ROOM_EVENTS.PLACEMENT, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const parsed = parsePlacementPayload(payload);
      const view = await roomService.submitPlacement(parsed.roomCode, userId, parsed);
      io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
      return view;
    });
  });

  socket.on(ROOM_EVENTS.LEAVE, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const { roomCode } = parseRoomCodePayload(payload);
      const result = await roomService.leaveRoom(roomCode, userId, socket.id);
      const resultRoomCode = result.closed ? result.roomCode : result.view.roomCode;
      await socket.leave(resultRoomCode);

      if (result.closed) {
        io.to(resultRoomCode).emit(ROOM_EVENTS.CLOSED, {
          roomCode: resultRoomCode,
          reason: 'Host left the room',
        });
      } else {
        io.to(resultRoomCode).emit(ROOM_EVENTS.STATE, result.view);
      }

      return result;
    });
  });

  socket.on(ROOM_EVENTS.RECONNECT, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const { roomCode } = parseRoomCodePayload(payload);
      const view = await roomService.reconnectRoom(roomCode, userId, socket.id);
      await socket.join(view.roomCode);
      io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
      return view;
    });
  });

  socket.on(ROOM_EVENTS.SURRENDER, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const { roomCode } = parseRoomCodePayload(payload);
      const view = await roomService.surrenderRoom(roomCode, userId);
      io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
      return view;
    });
  });

  socket.on(GAME_EVENTS.SHOT, async (payload: unknown, ackValue?: unknown) => {
    await execute(socket, ackValue, async () => {
      const { roomCode, x, y } = parseShotPayload(payload);
      return roomService.takeShot(roomCode, userId, { x, y });
    });
  });

  socket.on('disconnect', () => {
    const result = roomService.disconnectSocket(socket.id);

    if (result) {
      io.to(result.roomCode).emit(ROOM_EVENTS.STATE, result.view);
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
    const code = getErrorCode(error);

    if (typeof ackValue === 'function') {
      (ackValue as RoomAck)({ success: false, message, code });
    } else {
      socket.emit(ROOM_EVENTS.ERROR, { message, code });
    }
  }
}

function getErrorCode(error: unknown): ErrorCode {
  if (error instanceof ApiError) {
    return error.code;
  }

  if (typeof error === 'object' && error !== null && 'code' in error && isErrorCode(error.code)) {
    return error.code;
  }

  return ERROR_CODES.INTERNAL_ERROR;
}
