import type { Server as HttpServer } from 'node:http';
import type { Server as IoServer } from 'socket.io';

import { logger } from './logger.js';

export async function gracefulShutdown(httpServer: HttpServer, io: IoServer, signal: string): Promise<void> {
  logger.info(`Received ${signal}, starting graceful shutdown`);

  try {
    io.disconnectSockets(true);
    await io.close();
    logger.info('Socket.IO connections closed');
  } catch (error) {
    logger.error('Error while closing Socket.IO', { error });
  }

  try {
    await new Promise<void>((resolve, reject) => {
      httpServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
    logger.info('HTTP server closed');
  } catch (error) {
    logger.error('Error while closing HTTP server', { error });
    process.exitCode = 1;
  }

  logger.info('Graceful shutdown complete');
}

/* v8 ignore start */
export function registerShutdownHandlers(httpServer: HttpServer, io: IoServer): void {
  let isShuttingDown = false;

  async function shutdown(signal: string): Promise<void> {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;
    await gracefulShutdown(httpServer, io, signal);
    process.exit();
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}
/* v8 ignore stop */
