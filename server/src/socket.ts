import type { Server as IoServer } from 'socket.io';

import { ERROR_CODES, GAME_EVENTS, ROOM_EVENTS, userRoom } from '@seabattle/game-protocol';
import jwt from 'jsonwebtoken';

import type { RoomService } from './services/room/room.service.js';

import { env } from './config/env.js';
import { logger } from './logger.js';
import { presenceRegistry } from './services/presence/index.js';
import { EMAIL_VERIFICATION_REQUIRED_MESSAGE, isEmailVerified } from './services/user/user.service.js';
import { registerRoomSocketHandlers } from './socketRooms.js';

export function registerSocketHandlers(io: IoServer, roomService: RoomService): void {
  roomService.setGameStateListener((events) => {
    for (const { userId, view } of events) {
      io.to(userRoom(userId)).emit(GAME_EVENTS.STATE, view);
    }
  });

  roomService.setRoomStateListener((view) => {
    io.to(view.roomCode).emit(ROOM_EVENTS.STATE, view);
  });

  roomService.setRoomClosedListener((event) => {
    io.to(event.roomCode).emit(ROOM_EVENTS.CLOSED, event);
  });

  io.use(async (socket, next) => {
    if (env.AUTH_BYPASS) {
      socket.data.userId = 'bypass-user-id';
      next();
      return;
    }

    const token = socket.handshake.auth.token;

    if (typeof token !== 'string') {
      next(createSocketAuthError('Unauthorized', ERROR_CODES.UNAUTHORIZED));
      return;
    }

    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId: string };
      const emailVerified = await isEmailVerified(payload.userId);

      if (!emailVerified) {
        next(createSocketAuthError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, ERROR_CODES.EMAIL_NOT_VERIFIED));
        return;
      }

      socket.data.userId = payload.userId;
      next();
    } catch {
      next(createSocketAuthError('Unauthorized', ERROR_CODES.UNAUTHORIZED));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;

    logger.info('Socket connected', { socketId: socket.id, userId });
    presenceRegistry.addSocket(userId, socket.id);
    registerRoomSocketHandlers(io, socket, roomService);

    socket.on('disconnect', (reason) => {
      presenceRegistry.removeSocket(userId, socket.id);
      logger.info('Socket disconnected', { socketId: socket.id, reason });
    });
  });
}

function createSocketAuthError(message: string, code: string): Error {
  return Object.assign(new Error(message), { data: { code } });
}
