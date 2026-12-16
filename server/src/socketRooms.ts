import type { Server as IoServer, Socket } from 'socket.io';

import {
  GAME_EVENTS,
  parseReadyPayload,
  parseRoomCodePayload,
  parseShotPayload,
  ROOM_EVENTS,
  type SocketAck,
} from '@seabattle/game-protocol';

import type { RoomService } from './services/room.service.js';

type RoomAck = (response: SocketAck<unknown>) => void;

export function registerRoomSocketHandlers(io: IoServer, socket: Socket, roomService: RoomService): void {
  const userId = socket.data.userId as string;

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
      const result = await roomService.takeShot(roomCode, userId, { x, y });
      io.to(result.game.roomCode).emit(GAME_EVENTS.STATE, result.game);
      return result;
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

    if (typeof ackValue === 'function') {
      (ackValue as RoomAck)({ success: false, message });
    } else {
      socket.emit(ROOM_EVENTS.ERROR, { message });
    }
  }
}
