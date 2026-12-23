import type { Server as IoServer } from 'socket.io';

import { GAME_EVENTS, ROOM_EVENTS, userRoom } from '@seabattle/game-protocol';
import jwt from 'jsonwebtoken';

import type { RoomService } from './services/room/room.service.js';

import { env } from './config/env.js';
import { logger } from './logger.js';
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
      next(new Error('Unauthorized'));
      return;
    }

    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId: string };
      const emailVerified = await isEmailVerified(payload.userId);

      if (!emailVerified) {
        next(new Error(EMAIL_VERIFICATION_REQUIRED_MESSAGE));
        return;
      }

      socket.data.userId = payload.userId;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    logger.info('Socket connected', { socketId: socket.id, userId: socket.data.userId });
    registerRoomSocketHandlers(io, socket, roomService);

    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', { socketId: socket.id, reason });
    });
  });
}
