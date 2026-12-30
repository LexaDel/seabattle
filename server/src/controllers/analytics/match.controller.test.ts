import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getMatchDetail, getMatchHistory, reportAiMatch } from '../../services/analytics/history/index.js';
import { getMatchDetailController, listMatchesController, reportAiMatchController } from './match.controller.js';

vi.mock('../../services/analytics/history/index.js', () => ({
  getMatchHistory: vi.fn(),
  getMatchDetail: vi.fn(),
  reportAiMatch: vi.fn(),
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
    { mode: 'ai' },
    { mode: 'LOCAL' },
  ])('rejects invalid list query %j with 400 VALIDATION_ERROR', async (query) => {
    await expect(
      listMatchesController({ userId: 'u1', query } as unknown as Request, createResponse()),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
    expect(getMatchHistory).not.toHaveBeenCalled();
  });

  it('requires userId on list, detail and ai report', async () => {
    await expect(reportAiMatchController({ body: {} } as Request, createResponse())).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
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

  it('validates ai completion body and returns 201 on create / 200 on replay', async () => {
    vi.mocked(reportAiMatch).mockReset();
    vi.mocked(reportAiMatch).mockResolvedValue({ id: 'match-ai-1', created: true });

    const body = validAiBody();
    const createdRes = createResponse();
    await reportAiMatchController({ userId: 'u1', body } as unknown as Request, createdRes);

    expect(reportAiMatch).toHaveBeenCalledWith('u1', expect.objectContaining({ clientMatchId: body.clientMatchId }));
    expect(createdRes.status).toHaveBeenCalledWith(201);
    expect(createdRes.json).toHaveBeenCalledWith({ success: true, data: { id: 'match-ai-1' } });

    vi.mocked(reportAiMatch).mockResolvedValue({ id: 'match-ai-1', created: false });
    const replayRes = createResponse();
    await reportAiMatchController({ userId: 'u1', body } as unknown as Request, replayRes);
    expect(replayRes.status).toHaveBeenCalledWith(200);

    const invalidCases = [
      { ...body, clientMatchId: 'not-a-uuid' },
      { ...body, aiDifficulty: 'medium-plus' },
      { ...body, result: 'draw' },
      { ...body, finishedAt: '2026-12-01T09:00:00.000Z' },
      { ...body, you: { ...body.you, misses: 99 } },
    ];

    for (const invalidBody of invalidCases) {
      await expect(
        reportAiMatchController({ userId: 'u1', body: invalidBody } as unknown as Request, createResponse()),
      ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
    }

    expect(reportAiMatch).toHaveBeenCalledTimes(2);
  });
});

function validAiBody() {
  const board = {
    version: 1 as const,
    fieldSize: 10,
    cells: Array.from({ length: 100 }, (_, index) => ({
      x: Math.floor(index / 10),
      y: index % 10,
      state: 'empty' as const,
      shipId: null,
    })),
    ships: [],
  };
  const side = {
    shots: 2,
    hits: 1,
    misses: 1,
    shipStats: [
      { shipSize: 1, count: 0 },
      { shipSize: 2, count: 0 },
      { shipSize: 3, count: 0 },
      { shipSize: 4, count: 0 },
    ],
    board,
  };

  return {
    clientMatchId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    aiDifficulty: 'medium',
    startedAt: '2026-12-01T10:00:00.000Z',
    finishedAt: '2026-12-01T10:05:00.000Z',
    result: 'win',
    you: side,
    ai: side,
  };
}
