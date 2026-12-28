import { userRoom } from '@seabattle/game-protocol';
import cors from 'cors';
import express from 'express';
import { createServer } from 'node:http';
import { Server as IoServer } from 'socket.io';

import { getCorsOrigin } from './config/cors.js';
import { env } from './config/env.js';
import { healthHandler } from './health.js';
import { logger } from './logger.js';
import { apiNotFoundMiddleware, errorHandler } from './middleware/errors/index.js';
import { noStoreMiddleware } from './middleware/http/index.js';
import { authRoutes } from './routes/auth/index.js';
import { friendRoutes } from './routes/friends/index.js';
import { matchRoutes } from './routes/match/index.js';
import { ratingRoutes } from './routes/rating/index.js';
import { PresenceService } from './services/presence/index.js';
import { RoomService } from './services/room/room.service.js';
import { registerShutdownHandlers } from './shutdown.js';
import { registerSocketHandlers } from './socket.js';

export interface Server {
  app: ReturnType<typeof express>;
  httpServer: ReturnType<typeof createServer>;
  io: IoServer;
  start: (port?: number) => Promise<number>;
  stop: () => Promise<void>;
}

export function createServerInstance(): Server {
  const app = express();
  const corsOrigin = getCorsOrigin(env.NODE_ENV, env.CLIENT_ORIGIN);

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json());

  app.use('/api', noStoreMiddleware);
  app.get(`/api/${env.API_VERSION}/health`, healthHandler);
  app.get('/', healthHandler);
  app.use(`/api/${env.API_VERSION}/auth`, authRoutes);
  app.use(`/api/${env.API_VERSION}/matches`, matchRoutes);
  app.use(`/api/${env.API_VERSION}/rating`, ratingRoutes);
  app.use(`/api/${env.API_VERSION}/friends`, friendRoutes);
  app.use('/api', apiNotFoundMiddleware);
  app.use(errorHandler);

  const httpServer = createServer(app);

  const io = new IoServer(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
  });

  const roomService = new RoomService();
  roomService.startCleanup();

  const presenceService = new PresenceService({
    gracePeriodMs: env.PRESENCE_GRACE_PERIOD_MS,
    emitToUser: (targetUserId, event, payload) => {
      io.to(userRoom(targetUserId)).emit(event, payload);
    },
  });
  app.set('presenceService', presenceService);

  registerSocketHandlers(io, roomService, presenceService);
  registerShutdownHandlers(httpServer, io);

  return {
    app,
    httpServer,
    io,
    start: (port = env.PORT) =>
      new Promise<number>((resolve) => {
        httpServer.listen(port, () => {
          const address = httpServer.address() as { port: number };

          logger.info(`Server listening on port ${address.port}`, {
            port: address.port,
            nodeEnv: env.NODE_ENV,
            clientOrigin: env.CLIENT_ORIGIN,
          });
          resolve(address.port);
        });
      }),
    stop: () =>
      new Promise((resolve, reject) => {
        roomService.stopCleanup();
        presenceService.stop();
        io.disconnectSockets(true);
        io.close();
        httpServer.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      }),
  };
}
