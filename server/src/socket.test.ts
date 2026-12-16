import jwt from 'jsonwebtoken';
import { io as ClientIo } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 3001,
    DATABASE_URL: 'postgresql://seabattle:seabattle@localhost:5432/seabattle',
    CLIENT_ORIGIN: 'http://localhost:4173',
    APP_URL: 'http://localhost:4173',
    LOG_LEVEL: 'silent',
    API_VERSION: 'v1',
    JWT_ACCESS_SECRET: 'socket-test-secret-at-least-32-characters',
    ACCESS_TOKEN_TTL_SECONDS: 900,
    REFRESH_TOKEN_TTL_DAYS: 7,
    MAIL_PROVIDER: 'console',
    MAIL_FROM: 'Seabattle <no-reply@seabattle.local>',
    AUTH_BYPASS: false,
  },
}));

vi.mock('./prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from './prisma.js';
import { createServerInstance } from './server.js';

const JWT_ACCESS_SECRET = 'socket-test-secret-at-least-32-characters';

describe('socket auth', () => {
  let server: ReturnType<typeof createServerInstance>;
  let port: number;

  beforeEach(async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ emailVerifiedAt: new Date() } as never);
    server = createServerInstance();
    port = await server.start(0);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await server.stop();
  });

  it('rejects a connection without a token', async () => {
    const client = ClientIo(`http://localhost:${port}`);

    await expect(
      new Promise<void>((resolve, reject) => {
        client.on('connect', () => {
          client.disconnect();
          reject(new Error('Should not connect'));
        });
        client.on('connect_error', (error) => {
          client.disconnect();
          if (error.message === 'Unauthorized') {
            resolve();
          } else {
            reject(error);
          }
        });
      }),
    ).resolves.toBeUndefined();
  });

  it('accepts a connection with a valid access token', async () => {
    const token = jwt.sign({ userId: 'user-1' }, JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const client = ClientIo(`http://localhost:${port}`, { auth: { token } });

    await expect(
      new Promise<void>((resolve, reject) => {
        client.on('connect', () => {
          client.disconnect();
          resolve();
        });
        client.on('connect_error', (error) => {
          client.disconnect();
          reject(error);
        });
      }),
    ).resolves.toBeUndefined();
  });

  it('rejects a connection when the email is not verified', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ emailVerifiedAt: null } as never);
    const token = jwt.sign({ userId: 'user-1' }, JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const client = ClientIo(`http://localhost:${port}`, { auth: { token } });

    await expect(
      new Promise<void>((resolve, reject) => {
        client.on('connect', () => {
          client.disconnect();
          reject(new Error('Should not connect'));
        });
        client.on('connect_error', (error) => {
          client.disconnect();
          if (error.message === 'Email verification is required for online play and statistics') {
            resolve();
          } else {
            reject(error);
          }
        });
      }),
    ).resolves.toBeUndefined();
  });

  it('rejects a connection with an invalid token', async () => {
    const client = ClientIo(`http://localhost:${port}`, { auth: { token: 'invalid' } });

    await expect(
      new Promise<void>((resolve, reject) => {
        client.on('connect', () => {
          client.disconnect();
          reject(new Error('Should not connect'));
        });
        client.on('connect_error', (error) => {
          client.disconnect();
          if (error.message === 'Unauthorized') {
            resolve();
          } else {
            reject(error);
          }
        });
      }),
    ).resolves.toBeUndefined();
  });
});
