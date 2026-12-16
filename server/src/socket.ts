import type { Server as IoServer } from 'socket.io';

import jwt from 'jsonwebtoken';

import { env } from './config/env.js';
import { logger } from './logger.js';

export function registerSocketHandlers(io: IoServer): void {
  io.use((socket, next) => {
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

      socket.data.userId = payload.userId;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    logger.info('Socket connected', { socketId: socket.id, userId: socket.data.userId });

    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', { socketId: socket.id, reason });
    });
  });
}
