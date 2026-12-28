import type { Server as IoServer } from 'socket.io';

import { ERROR_CODES, GAME_EVENTS, ROOM_EVENTS, userRoom } from '@seabattle/game-protocol';
import jwt from 'jsonwebtoken';

import type { PresenceService } from './services/presence/index.js';
import type { RoomService } from './services/room/room.service.js';

import { env } from './config/env.js';
import { logger } from './logger.js';
import { defaultPresenceService } from './services/presence/index.js';
import {
  EMAIL_VERIFICATION_REQUIRED_MESSAGE,
  getUserPresenceMode,
  isEmailVerified,
} from './services/user/user.service.js';
import { registerRoomSocketHandlers } from './socketRooms.js';

export function registerSocketHandlers(
  io: IoServer,
  roomService: RoomService,
  presenceService: PresenceService = defaultPresenceService,
): void {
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
      socket.data.presenceMode = 'AUTO';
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
      const [emailVerified, presenceMode] = await Promise.all([
        isEmailVerified(payload.userId),
        getUserPresenceMode(payload.userId),
      ]);

      if (!emailVerified) {
        next(createSocketAuthError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, ERROR_CODES.EMAIL_NOT_VERIFIED));
        return;
      }

      socket.data.userId = payload.userId;
      socket.data.presenceMode = presenceMode;
      next();
    } catch {
      next(createSocketAuthError('Unauthorized', ERROR_CODES.UNAUTHORIZED));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;

    logger.info('Socket connected', { socketId: socket.id, userId });

    if (!env.AUTH_BYPASS) {
      const mode = (socket.data.presenceMode as 'AUTO' | 'INVISIBLE' | undefined) ?? 'AUTO';
      presenceService.connect(userId, socket.id, mode);
    }

    registerRoomSocketHandlers(io, socket, roomService);

    socket.on('disconnect', (reason) => {
      presenceService.disconnect(userId, socket.id);
      logger.info('Socket disconnected', { socketId: socket.id, reason });
    });
  });
}

function createSocketAuthError(message: string, code: string): Error {
  return Object.assign(new Error(message), { data: { code } });
}
