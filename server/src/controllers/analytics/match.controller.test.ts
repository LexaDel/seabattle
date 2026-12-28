import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getMatchDetail, getMatchHistory } from '../../services/analytics/history/index.js';
import { getMatchDetailController, listMatchesController } from './match.controller.js';

vi.mock('../../services/analytics/history/index.js', () => ({
  getMatchHistory: vi.fn(),
  getMatchDetail: vi.fn(),
}));

const createResponse = (): Response =>
  ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }) as unknown as Response;

describe('match controllers', () => {
  beforeEach(() => {
    vi.mocked(getMatchHistory)
      .mockReset()
      .mockResolvedValue({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
    vi.mocked(getMatchDetail)
      .mockReset()
      .mockResolvedValue({ id: 'm1' } as never);
  });

  it('parses defaults and forwards validated filters to getMatchHistory', async () => {
    const res = createResponse();
    await listMatchesController({ userId: 'u1', query: {} } as unknown as Request, res);
    expect(getMatchHistory).toHaveBeenCalledWith('u1', { page: 1, limit: 20 });
    expect(res.status).toHaveBeenCalledWith(200);

    const res2 = createResponse();
    await listMatchesController(
      {
        userId: 'u1',
        query: {
          page: '2',
          limit: '15',
          result: 'win',
          opponent: ' Alice ',
          from: '2026-11-01T00:00:00.000Z',
          to: '2026-12-01T00:00:00.000Z',
        },
      } as unknown as Request,
      res2,
    );
    expect(getMatchHistory).toHaveBeenLastCalledWith('u1', {
      page: 2,
      limit: 15,
      result: 'win',
      opponent: 'Alice',
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-12-01T00:00:00.000Z',
    });
  });

  it.each([
    { page: '0' },
    { page: '-1' },
    { page: '1.5' },
    { page: ['1', '2'] },
    { limit: '0' },
    { limit: '101' },
    { limit: 'abc' },
    { result: 'WIN' },
    { opponent: '' },
    { from: 'yesterday' },
    { to: '2026-13-01' },
  ])('rejects invalid list query %j with 400 VALIDATION_ERROR', async (query) => {
    await expect(
      listMatchesController({ userId: 'u1', query } as unknown as Request, createResponse()),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
    expect(getMatchHistory).not.toHaveBeenCalled();
  });

  it('requires userId on list and detail', async () => {
    await expect(listMatchesController({ query: {} } as Request, createResponse())).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
    await expect(getMatchDetailController({ params: { id: 'm1' } } as Request, createResponse())).rejects.toMatchObject(
      {
        statusCode: 401,
      },
    );
  });

  it('validates match id param and returns detail', async () => {
    const res = createResponse();
    await getMatchDetailController({ userId: 'u1', params: { id: ' m1 ' } } as unknown as Request, res);
    expect(getMatchDetail).toHaveBeenCalledWith('u1', 'm1');
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { id: 'm1' } });

    for (const id of ['', '   ']) {
      await expect(
        getMatchDetailController({ userId: 'u1', params: { id } } as Request, createResponse()),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }
  });
});
