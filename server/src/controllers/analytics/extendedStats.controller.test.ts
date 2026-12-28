import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getExtendedStats } from '../../services/analytics/extendedStats/getExtendedStats.js';
import { extendedStatsController } from './extendedStats.controller.js';

vi.mock('../../services/analytics/extendedStats/getExtendedStats.js', () => ({
  getExtendedStats: vi.fn(),
}));

const createResponse = (): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }) as unknown as Response;

describe('extendedStatsController', () => {
  beforeEach(() => {
    vi.mocked(getExtendedStats)
      .mockReset()
      .mockResolvedValue({ matches: 0 } as never);
  });

  it('returns extended stats for default or all period', async () => {
    const res = createResponse();
    await extendedStatsController({ userId: 'u1', query: {} } as Request, res);
    expect(getExtendedStats).toHaveBeenNthCalledWith(1, 'u1');
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { matches: 0 } });

    await extendedStatsController({ userId: 'u1', query: { period: 'all' } } as unknown as Request, createResponse());
    expect(getExtendedStats).toHaveBeenNthCalledWith(2, 'u1');
  });

  it('rejects unsupported periods and missing auth', async () => {
    await expect(
      extendedStatsController({ userId: 'u1', query: { period: 'month' } } as unknown as Request, createResponse()),
    ).rejects.toMatchObject({ statusCode: 400, code: 'UNSUPPORTED_PERIOD' });
    await expect(
      extendedStatsController({ userId: 'u1', query: { period: null } } as unknown as Request, createResponse()),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
    await expect(extendedStatsController({ query: {} } as Request, createResponse())).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  });
});
