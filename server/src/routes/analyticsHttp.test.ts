import express from 'express';
import jwt from 'jsonwebtoken';
import { createServer, type Server as HttpServer } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { extendedStatsController } from '../controllers/extendedStats.controller.js';
import { apiNotFoundMiddleware } from '../middleware/apiNotFound.middleware.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { noStoreMiddleware } from '../middleware/noStore.middleware.js';
import { verifiedEmailMiddleware } from '../middleware/verifiedEmail.middleware.js';
import { prisma } from '../prisma.js';
import { isEmailVerified } from '../services/user/user.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { matchRoutes } from './match.routes.js';
import { ratingRoutes } from './rating.routes.js';

const SECRET = 'http-test-secret-at-least-32-characters-long';

vi.mock('../config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    API_VERSION: 'v1',
    JWT_ACCESS_SECRET: 'http-test-secret-at-least-32-characters-long',
    AUTH_BYPASS: false,
    LOG_LEVEL: 'error',
  },
}));

vi.mock('../prisma.js', () => ({
  prisma: {
    matchParticipant: { findMany: vi.fn(), count: vi.fn(), aggregate: vi.fn() },
    match: { findFirst: vi.fn() },
    matchShipStat: { groupBy: vi.fn() },
    ratingState: { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
  },
}));

vi.mock('../services/user/user.service.js', () => ({
  EMAIL_VERIFICATION_REQUIRED_MESSAGE: 'Email verification is required for online play and statistics',
  isEmailVerified: vi.fn(),
}));

let server: HttpServer;
let baseUrl: string;

function token(userId = 'user-1'): string {
  return jwt.sign({ userId }, SECRET);
}

async function get(path: string, authToken?: string) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
  });
  const body = await response.json();

  return { status: response.status, cacheControl: response.headers.get('cache-control'), body };
}

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', noStoreMiddleware);
  app.use('/api/v1/matches', matchRoutes);
  app.use('/api/v1/rating', ratingRoutes);
  const statsRouter = express.Router();
  statsRouter.get(
    '/me/stats/extended',
    authMiddleware,
    asyncHandler(verifiedEmailMiddleware),
    asyncHandler(extendedStatsController),
  );
  app.use('/api/v1/auth', statsRouter);
  app.use('/api', apiNotFoundMiddleware);
  app.use(errorHandler);

  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe('analytics HTTP endpoints (real JWT/middlewares/services, mocked prisma)', () => {
  beforeEach(() => {
    vi.mocked(isEmailVerified).mockReset().mockResolvedValue(true);
    vi.mocked(prisma.matchParticipant.findMany).mockReset().mockResolvedValue([]);
    vi.mocked(prisma.matchParticipant.count).mockReset().mockResolvedValue(0);
    vi.mocked(prisma.matchParticipant.aggregate)
      .mockReset()
      .mockResolvedValue({ _sum: { shots: null, hits: null } } as never);
    vi.mocked(prisma.match.findFirst)
      .mockReset()
      .mockResolvedValue(null as never);
    vi.mocked(prisma.matchShipStat.groupBy)
      .mockReset()
      .mockResolvedValue([] as never);
    vi.mocked(prisma.ratingState.findMany).mockReset().mockResolvedValue([]);
    vi.mocked(prisma.ratingState.count).mockReset().mockResolvedValue(0);
    vi.mocked(prisma.ratingState.findUnique)
      .mockReset()
      .mockResolvedValue(null as never);
    vi.mocked(prisma.user.findUnique)
      .mockReset()
      .mockResolvedValue({ wins: 0, losses: 0 } as never);
  });

  it('returns 401 UNAUTHORIZED with no-store on all four endpoints without/invalid token', async () => {
    for (const path of ['/api/v1/matches', '/api/v1/matches/m1', '/api/v1/rating', '/api/v1/auth/me/stats/extended']) {
      const missing = await get(path);
      expect(missing.status).toBe(401);
      expect(missing.cacheControl).toBe('no-store');
      expect(missing.body).toMatchObject({ success: false, status: 401, code: 'UNAUTHORIZED' });

      const invalid = await get(path, 'not-a-valid-jwt');
      expect(invalid.status).toBe(401);
      expect(invalid.cacheControl).toBe('no-store');
    }
  });

  it('returns 403 EMAIL_NOT_VERIFIED when email is unverified and no-store on errors', async () => {
    vi.mocked(isEmailVerified).mockResolvedValue(false);

    for (const path of ['/api/v1/matches', '/api/v1/matches/m1', '/api/v1/rating', '/api/v1/auth/me/stats/extended']) {
      const result = await get(path, token());
      expect(result.status).toBe(403);
      expect(result.cacheControl).toBe('no-store');
      expect(result.body.code).toBe('EMAIL_NOT_VERIFIED');
    }
  });

  it('serves empty matches and extended stats with stable shape, no-store and no private user fields', async () => {
    const matches = await get('/api/v1/matches', token());
    expect(matches.status).toBe(200);
    expect(matches.cacheControl).toBe('no-store');
    expect(matches.body).toEqual({
      success: true,
      data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } },
    });

    const stats = await get('/api/v1/auth/me/stats/extended?period=all', token());
    expect(stats.status).toBe(200);
    expect(stats.cacheControl).toBe('no-store');
    expect(stats.body.data).toMatchObject({
      matches: 0,
      wins: 0,
      losses: 0,
      winRate: null,
      avgAccuracy: null,
      previousPeriod: null,
    });
    expect(JSON.stringify(stats.body)).not.toContain('email');
    expect(JSON.stringify(stats.body)).not.toContain('password');
  });

  it('returns stable validation errors for bad pagination, result, dates and periods', async () => {
    const badQueries: Array<[string, string]> = [
      ['/api/v1/matches?page=0', 'VALIDATION_ERROR'],
      ['/api/v1/matches?limit=101', 'VALIDATION_ERROR'],
      ['/api/v1/matches?result=WIN', 'VALIDATION_ERROR'],
      ['/api/v1/matches?from=bad', 'VALIDATION_ERROR'],
      ['/api/v1/rating?limit=0', 'VALIDATION_ERROR'],
      ['/api/v1/rating?period=month', 'UNSUPPORTED_PERIOD'],
      ['/api/v1/rating?period=week&period=all', 'VALIDATION_ERROR'],
      ['/api/v1/auth/me/stats/extended?period=year', 'UNSUPPORTED_PERIOD'],
    ];

    for (const [path, code] of badQueries) {
      const result = await get(path, token());
      expect(result.status, path).toBe(400);
      expect(result.body.code, path).toBe(code);
      expect(result.cacheControl).toBe('no-store');
    }
  });

  it('gives identical 404 NOT_FOUND for non-participant and nonexistent match detail', async () => {
    vi.mocked(prisma.match.findFirst).mockResolvedValue(null as never);

    const a = await get('/api/v1/matches/other-users-match', token());
    const b = await get('/api/v1/matches/nonexistent-match', token());

    expect(a.status).toBe(404);
    expect(a.cacheControl).toBe('no-store');
    expect(a.body).toEqual(b.body);
    expect(a.body).toMatchObject({ success: false, status: 404, code: 'NOT_FOUND' });
  });

  it('serves rating leaderboard with ranked=false without fake rating', async () => {
    const result = await get('/api/v1/rating', token());

    expect(result.status).toBe(200);
    expect(result.body.data.items).toEqual([]);
    expect(result.body.data.me).toEqual({
      ranked: false,
      rank: null,
      rating: null,
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
    });
  });

  it('keeps API 404 JSON handler for unknown routes', async () => {
    const result = await get('/api/v1/no-such-endpoint', token());
    expect(result.status).toBe(404);
    expect(result.cacheControl).toBe('no-store');
    expect(result.body).toMatchObject({ code: 'NOT_FOUND', message: 'API route not found' });
  });
});
