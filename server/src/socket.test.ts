import { ERROR_CODES } from '@seabattle/game-protocol';
import jwt from 'jsonwebtoken';
import { io as ClientIo, type Socket as ClientSocket } from 'socket.io-client';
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
    friendship: {
      findMany: vi.fn(),
    },
  },
}));

import type { PresenceService } from './services/presence/index.js';

import { prisma } from './prisma.js';
import { createServerInstance } from './server.js';

const JWT_ACCESS_SECRET = 'socket-test-secret-at-least-32-characters';

interface SocketHandshakeError extends Error {
  data?: { code?: string };
}

function expectHandshakeRejected(url: string, auth?: Record<string, unknown>): Promise<SocketHandshakeError> {
  return new Promise<SocketHandshakeError>((resolve, reject) => {
    const client: ClientSocket = ClientIo(url, {
      ...(auth !== undefined ? { auth } : {}),
      autoConnect: false,
      reconnection: false,
    });
    const timer = setTimeout(() => {
      client.removeAllListeners();
      client.disconnect();
      reject(new Error('Timed out waiting for socket handshake rejection'));
    }, 5_000);

    client.once('connect', () => {
      clearTimeout(timer);
      client.removeAllListeners();
      client.disconnect();
      reject(new Error('Expected socket handshake to be rejected, but it connected'));
    });
    client.once('connect_error', (error: SocketHandshakeError) => {
      clearTimeout(timer);
      client.removeAllListeners();
      client.disconnect();
      resolve(error);
    });
    client.connect();
  });
}

describe('socket auth', () => {
  let server: ReturnType<typeof createServerInstance>;
  let port: number;

  beforeEach(async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ emailVerifiedAt: new Date() } as never);
    vi.mocked(prisma.friendship.findMany).mockResolvedValue([]);
    server = createServerInstance();
    port = await server.start(0);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await server.stop();
  });

  it('tracks connected sockets per user until the last tab disconnects with grace window', async () => {
    const presenceService = server.app.get('presenceService') as PresenceService;
    const token = jwt.sign({ userId: 'user-tabs' }, JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const first = ClientIo(`http://localhost:${port}`, { auth: { token }, autoConnect: false });
    const second = ClientIo(`http://localhost:${port}`, { auth: { token }, autoConnect: false });

    const connectClient = (client: typeof first) =>
      new Promise<void>((resolve, reject) => {
        client.on('connect', () => resolve());
        client.on('connect_error', reject);
        client.connect();
      });
    const disconnectClient = (client: typeof first) =>
      new Promise<void>((resolve) => {
        client.on('disconnect', () => resolve());
        client.disconnect();
      });

    try {
      await connectClient(first);
      await vi.waitFor(() => expect(presenceService.activeSocketCount('user-tabs')).toBe(1));

      await connectClient(second);
      await vi.waitFor(() => expect(presenceService.activeSocketCount('user-tabs')).toBe(2));

      await disconnectClient(first);
      await vi.waitFor(() => expect(presenceService.activeSocketCount('user-tabs')).toBe(1));
      expect(presenceService.isPresent('user-tabs')).toBe(true);

      await disconnectClient(second);
      await vi.waitFor(() => expect(presenceService.activeSocketCount('user-tabs')).toBe(0));
      expect(presenceService.isPresent('user-tabs')).toBe(true);
    } finally {
      first.disconnect();
      second.disconnect();
    }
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

  it('exposes error.data.code UNAUTHORIZED on handshake errors for missing, invalid, wrong-secret and expired tokens', async () => {
    const url = `http://localhost:${port}`;
    const unsignedNoneAlgToken = 'eyJhbGciOiJub25lIn0.eyJ1c2VySWQiOiJ1c2VyLTEifQ.';
    const unauthorizedAuths: Array<Record<string, unknown> | undefined> = [
      undefined,
      { token: 12_345 },
      { token: 'garbage-token' },
      { token: unsignedNoneAlgToken },
      { token: jwt.sign({ userId: 'user-1' }, 'wrong-secret-at-least-32-characters-long', { expiresIn: '1h' }) },
      { token: jwt.sign({ userId: 'user-1' }, JWT_ACCESS_SECRET, { expiresIn: -60 }) },
    ];

    for (const auth of unauthorizedAuths) {
      const error = await expectHandshakeRejected(url, auth);
      expect(error.message).toBe('Unauthorized');
      expect(error.data?.code).toBe(ERROR_CODES.UNAUTHORIZED);
    }

    // Bad or missing JWT must be rejected before any user DB lookup runs.
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('exposes error.data.code EMAIL_NOT_VERIFIED for unverified email and for valid-format JWT of nonexistent user', async () => {
    const url = `http://localhost:${port}`;

    vi.mocked(prisma.user.findUnique).mockResolvedValue({ emailVerifiedAt: null, presenceMode: 'AUTO' } as never);
    const unverifiedToken = jwt.sign({ userId: 'unverified-user' }, JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const unverifiedError = await expectHandshakeRejected(url, { token: unverifiedToken });
    expect(unverifiedError.data?.code).toBe(ERROR_CODES.EMAIL_NOT_VERIFIED);
    expect(unverifiedError.message).toBe('Email verification is required for online play and statistics');

    // For a valid JWT whose user row does not exist in DB, prisma.user.findUnique returns null and
    // isEmailVerified() returns false (user?.emailVerifiedAt != null), so socket.ts rejects with
    // EMAIL_NOT_VERIFIED (same as HTTP verifiedEmailMiddleware). UNAUTHORIZED is reserved for failed
    // token verification (missing/bad signature/expired token), covered above.
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null as never);
    const ghostToken = jwt.sign({ userId: 'nonexistent-user-id' }, JWT_ACCESS_SECRET, { expiresIn: '1h' });
    const ghostError = await expectHandshakeRejected(url, { token: ghostToken });
    expect(ghostError.data?.code).toBe(ERROR_CODES.EMAIL_NOT_VERIFIED);
    expect(ghostError.message).toBe('Email verification is required for online play and statistics');
    expect(prisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'nonexistent-user-id' } }),
    );
  });
});
