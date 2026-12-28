import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getRatingLeaderboard } from '../../services/rating/getRatingLeaderboard.js';
import { getRatingController } from './rating.controller.js';

vi.mock('../../services/rating/getRatingLeaderboard.js', () => ({
  getRatingLeaderboard: vi.fn(),
}));

const createResponse = (): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }) as unknown as Response;

describe('getRatingController', () => {
  beforeEach(() => {
    vi.mocked(getRatingLeaderboard)
      .mockReset()
      .mockResolvedValue({
        items: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        me: { ranked: false, rank: null, rating: null, wins: 0, losses: 0, matchesPlayed: 0 },
      });
  });

  it('supports omitted period and explicit all', async () => {
    await getRatingController({ userId: 'u1', query: {} } as Request, createResponse());
    expect(getRatingLeaderboard).toHaveBeenNthCalledWith(1, 'u1', 1, 20);

    const res = createResponse();
    await getRatingController(
      { userId: 'u1', query: { period: 'all', page: '4', limit: '50' } } as unknown as Request,
      res,
    );
    expect(getRatingLeaderboard).toHaveBeenNthCalledWith(2, 'u1', 4, 50);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('returns UNSUPPORTED_PERIOD for non-all string periods and VALIDATION_ERROR for arrays', async () => {
    for (const period of ['week', 'season', '']) {
      await expect(
        getRatingController({ userId: 'u1', query: { period } } as unknown as Request, createResponse()),
      ).rejects.toMatchObject({ statusCode: 400, code: 'UNSUPPORTED_PERIOD' });
    }

    await expect(
      getRatingController({ userId: 'u1', query: { period: ['all'] } } as unknown as Request, createResponse()),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
    expect(getRatingLeaderboard).not.toHaveBeenCalled();
  });

  it('validates pagination and userId', async () => {
    for (const query of [{ page: '0' }, { limit: '101' }]) {
      await expect(getRatingController({ userId: 'u1', query } as Request, createResponse())).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }
    await expect(getRatingController({ query: {} } as Request, createResponse())).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  });
});
