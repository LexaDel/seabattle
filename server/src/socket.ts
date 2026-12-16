import type { Server as IoServer } from 'socket.io';

import { logger } from './logger.js';

export function registerSocketHandlers(io: IoServer): void {
  io.on('connection', (socket) => {
    logger.info('Socket connected', { socketId: socket.id });

    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', { socketId: socket.id, reason });
    });
  });
}
