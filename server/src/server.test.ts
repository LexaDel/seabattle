import { ERROR_CODES } from '@seabattle/game-protocol';
import { io as ClientIo } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./prisma.js', () => ({
  prisma: {
    battleInvite: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

vi.mock('./config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 3001,
    DATABASE_URL: 'postgresql://seabattle:seabattle@localhost:5432/seabattle',
    CLIENT_ORIGIN: 'http://localhost:4173',
    APP_URL: 'http://localhost:4173',
    LOG_LEVEL: 'info',
    API_VERSION: 'v1',
    JWT_ACCESS_SECRET: 'test-secret-at-least-32-characters-long',
    ACCESS_TOKEN_TTL_SECONDS: 900,
    REFRESH_TOKEN_TTL_DAYS: 7,
    MAIL_PROVIDER: 'console',
    MAIL_FROM: 'Seabattle <no-reply@seabattle.local>',
    AUTH_BYPASS: true,
  },
}));

vi.mock('./controllers/auth/index.js', () => ({
  loginController: vi.fn(),
  logoutController: vi.fn(),
  meController: vi.fn(),
  refreshController: vi.fn(),
  verifyEmailController: vi.fn(),
  resendVerificationController: vi.fn(),
  forgotPasswordController: vi.fn(),
  resetPasswordController: vi.fn(),
}));

vi.mock('./controllers/user/index.js', () => ({
  registerController: vi.fn(),
  statsController: vi.fn(),
}));

vi.mock('./controllers/analytics/index.js', () => ({
  listMatchesController: vi.fn(),
  reportAiMatchController: vi.fn(),
  getMatchDetailController: vi.fn(),
  extendedStatsController: vi.fn(),
}));

vi.mock('./controllers/rating/index.js', () => ({
  getRatingController: vi.fn(),
}));

vi.mock('./controllers/friends/index.js', () => ({
  listFriendsController: vi.fn(),
  createFriendRequestController: vi.fn(),
  acceptFriendRequestController: vi.fn(),
  declineFriendRequestController: vi.fn(),
  deleteFriendController: vi.fn(),
  updatePresenceModeController: vi.fn(),
}));

import { env } from './config/env.js';
import {
  extendedStatsController,
  getMatchDetailController,
  listMatchesController,
  reportAiMatchController,
} from './controllers/analytics/index.js';
import {
  forgotPasswordController,
  loginController,
  resendVerificationController,
  resetPasswordController,
  verifyEmailController,
} from './controllers/auth/index.js';
import {
  acceptFriendRequestController,
  createFriendRequestController,
  declineFriendRequestController,
  deleteFriendController,
  listFriendsController,
  updatePresenceModeController,
} from './controllers/friends/index.js';
import { getRatingController } from './controllers/rating/index.js';
import { registerController, statsController } from './controllers/user/index.js';
import { createServerInstance } from './server.js';
import { ApiError } from './utils/ApiError.js';

describe('server', () => {
  let server: ReturnType<typeof createServerInstance>;
  let port: number;

  beforeEach(async () => {
    vi.mocked(registerController).mockImplementation(async (_req, res) => {
      res.status(202).json({ success: true });
    });
    vi.mocked(loginController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(statsController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(listMatchesController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(reportAiMatchController).mockImplementation(async (_req, res) => {
      res.status(201).json({ success: true });
    });
    vi.mocked(getMatchDetailController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(getRatingController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(extendedStatsController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    for (const controller of [
      listFriendsController,
      createFriendRequestController,
      acceptFriendRequestController,
      declineFriendRequestController,
      updatePresenceModeController,
    ]) {
      vi.mocked(controller).mockImplementation(async (_req, res) => {
        res.status(200).json({ success: true });
      });
    }
    vi.mocked(deleteFriendController).mockImplementation(async (_req, res) => {
      res.status(204).end();
    });
    vi.mocked(verifyEmailController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(resendVerificationController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(forgotPasswordController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    vi.mocked(resetPasswordController).mockImplementation(async (_req, res) => {
      res.status(200).json({ success: true });
    });
    server = createServerInstance();
    port = await server.start(0);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await server.stop();
  });

  it('responds to healthcheck with status ok and package version', async () => {
    const response = await fetch(`http://localhost:${port}/api/v1/health`);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = (await response.json()) as {
      success: boolean;
      data: { status: string; version: string; buildId: string; timestamp: string };
    };
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(typeof body.data.version).toBe('string');
    expect(body.data.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(body.data.buildId).toBe(body.data.version);
    expect(typeof body.data.timestamp).toBe('string');
  });

  it('returns an injected build id from healthcheck for PWA diagnostics', async () => {
    const originalBuildId = env.BUILD_ID;
    Object.assign(env, { BUILD_ID: 'commit-sha-123' });

    try {
      const response = await fetch(`http://localhost:${port}/api/v1/health`);
      const body = (await response.json()) as { data: { buildId: string } };

      expect(body.data.buildId).toBe('commit-sha-123');
    } finally {
      Object.assign(env, { BUILD_ID: originalBuildId });
    }
  });

  it('falls back to the Railway commit SHA when BUILD_ID is not set', async () => {
    const originalBuildId = env.BUILD_ID;
    const originalCommitSha = env.RAILWAY_GIT_COMMIT_SHA;
    Object.assign(env, { BUILD_ID: undefined, RAILWAY_GIT_COMMIT_SHA: 'railway-sha-456' });

    try {
      const response = await fetch(`http://localhost:${port}/api/v1/health`);
      const body = (await response.json()) as { data: { buildId: string } };

      expect(body.data.buildId).toBe('railway-sha-456');
    } finally {
      Object.assign(env, { BUILD_ID: originalBuildId, RAILWAY_GIT_COMMIT_SHA: originalCommitSha });
    }
  });

  it('trusts the first proxy hop for client IP rate limits', () => {
    expect(server.app.get('trust proxy')).toBe(1);
  });

  it('accepts socket.io connections and emits disconnect', async () => {
    const client = ClientIo(`http://localhost:${port}`);

    await new Promise<void>((resolve, reject) => {
      client.on('connect', resolve);
      client.on('connect_error', reject);
    });

    const disconnectReason = await new Promise<string>((resolve) => {
      client.on('disconnect', (reason) => {
        resolve(reason);
      });
      client.disconnect();
    });

    expect(typeof disconnectReason).toBe('string');
  });

  it('can start on a specific port', async () => {
    const specificServer = createServerInstance();
    const specificPort = await specificServer.start(0);

    expect(typeof specificPort).toBe('number');
    expect(specificPort).toBeGreaterThan(0);

    await specificServer.stop();
  });

  it('rejects stop when the HTTP server close fails', async () => {
    vi.spyOn(server.httpServer, 'close').mockImplementation((callback?) => {
      if (typeof callback === 'function') {
        callback(new Error('close failure'));
      }
      return server.httpServer;
    });

    await expect(server.stop()).rejects.toThrow('close failure');
  });

  it('mounts auth routes under /api/:version/auth', async () => {
    const response = await fetch(`http://localhost:${port}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'password123', displayName: 'Test' }),
    });

    expect(response.status).toBe(202);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(registerController).toHaveBeenCalled();
  });

  it('mounts stage 3 history, rating and extended stats routes before API 404', async () => {
    const paths = [
      ['/api/v1/matches', listMatchesController],
      ['/api/v1/matches/match-1', getMatchDetailController],
      ['/api/v1/rating', getRatingController],
      ['/api/v1/auth/me/stats/extended', extendedStatsController],
    ] as const;

    for (const [path, controller] of paths) {
      const response = await fetch(`http://localhost:${port}${path}`, {
        headers: { Authorization: 'Bearer test-token' },
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(controller).toHaveBeenCalled();
    }

    const aiReport = await fetch(`http://localhost:${port}/api/v1/matches/ai`, {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(aiReport.status).toBe(201);
    expect(aiReport.headers.get('cache-control')).toBe('no-store');
    expect(reportAiMatchController).toHaveBeenCalled();
  });

  it('mounts stage 4 friends routes before API 404', async () => {
    const paths = [
      ['GET', '/api/v1/friends', listFriendsController, 200],
      ['POST', '/api/v1/friends/requests', createFriendRequestController, 200],
      ['POST', '/api/v1/friends/requests/req-1/accept', acceptFriendRequestController, 200],
      ['POST', '/api/v1/friends/requests/req-1/decline', declineFriendRequestController, 200],
      ['DELETE', '/api/v1/friends/friend-1', deleteFriendController, 204],
      ['PATCH', '/api/v1/friends/presence-mode', updatePresenceModeController, 200],
    ] as const;

    for (const [method, path, controller, expectedStatus] of paths) {
      const response = await fetch(`http://localhost:${port}${path}`, {
        method,
        headers: { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' },
        body: method === 'POST' || method === 'PATCH' ? '{}' : undefined,
      });

      expect(response.status).toBe(expectedStatus);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(controller).toHaveBeenCalled();
    }
  });

  it('returns JSON 404 with a stable code for unknown API routes', async () => {
    const response = await fetch(`http://localhost:${port}/api/v1/unknown`);

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({
      success: false,
      status: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: 'API route not found',
    });
  });

  it('mounts the protected statistics route', async () => {
    const response = await fetch(`http://localhost:${port}/api/v1/auth/me/stats`, {
      headers: { Authorization: 'Bearer test-token' },
    });

    expect(response.status).toBe(200);
    expect(statsController).toHaveBeenCalled();
  });

  it('mounts email verification routes', async () => {
    const verifyResponse = await fetch(`http://localhost:${port}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'verify-token' }),
    });

    expect(verifyResponse.status).toBe(200);
    expect(verifyEmailController).toHaveBeenCalled();

    const resendResponse = await fetch(`http://localhost:${port}/api/v1/auth/resend-verification`, {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
    });

    expect(resendResponse.status).toBe(200);
    expect(resendVerificationController).toHaveBeenCalled();
  });

  it('mounts password reset routes', async () => {
    const forgotResponse = await fetch(`http://localhost:${port}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com' }),
    });

    expect(forgotResponse.status).toBe(200);
    expect(forgotPasswordController).toHaveBeenCalled();

    const resetResponse = await fetch(`http://localhost:${port}/api/v1/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'reset-token', password: 'NewPassword123!' }),
    });

    expect(resetResponse.status).toBe(200);
    expect(resetPasswordController).toHaveBeenCalled();
  });

  it('passes async controller errors to the error handler', async () => {
    vi.mocked(registerController).mockImplementation(() => {
      throw new ApiError('bad request', 400);
    });

    const response = await fetch(`http://localhost:${port}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'password123', displayName: 'Test' }),
    });

    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = (await response.json()) as { message: string; code: string };
    expect(body.message).toBe('bad request');
    expect(body.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it('rate limits auth endpoints', async () => {
    const url = `http://localhost:${port}/api/v1/auth/register`;
    const body = JSON.stringify({ email: 'test@example.com', password: 'Password123!', displayName: 'Test' });

    for (let index = 0; index < 5; index += 1) {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
    }

    const blocked = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

    expect(blocked.status).toBe(429);
  });

  it('rate limits login attempts', async () => {
    const url = `http://localhost:${port}/api/v1/auth/login`;
    const body = JSON.stringify({ email: 'test@example.com', password: 'Password123!' });

    for (let index = 0; index < 5; index += 1) {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
    }

    const blocked = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

    expect(blocked.status).toBe(429);
  });
});
