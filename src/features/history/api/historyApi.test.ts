import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock('@/shared/api', () => ({
  apiRequest: api.apiRequest,
}));

import { getMatchDetail, getMatchHistory, reportAiMatch } from './historyApi';

describe('historyApi', () => {
  beforeEach(() => {
    api.apiRequest.mockReset();
    api.apiRequest.mockResolvedValue({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } });
  });

  it('loads the first page with default-style filters', async () => {
    await getMatchHistory('access-1', { page: 1, limit: 20 });

    expect(api.apiRequest).toHaveBeenCalledWith('/matches?page=1&limit=20', { accessToken: 'access-1' });
  });

  it('encodes all optional filters and trims the opponent', async () => {
    await getMatchHistory('access-1', {
      page: 2,
      limit: 100,
      result: 'loss',
      opponent: '  Alice  ',
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
    });

    expect(api.apiRequest).toHaveBeenCalledWith(
      '/matches?page=2&limit=100&result=loss&opponent=Alice&from=2026-01-01T00%3A00%3A00.000Z&to=2026-02-01T00%3A00%3A00.000Z',
      { accessToken: 'access-1' },
    );
  });

  it('omits an empty opponent filter', async () => {
    await getMatchHistory('access-1', { page: 1, limit: 20, opponent: '   ' });

    expect(api.apiRequest).toHaveBeenCalledWith('/matches?page=1&limit=20', { accessToken: 'access-1' });
  });

  it('encodes mode filter in list query and normalizes it with other filters', async () => {
    await getMatchHistory('access-1', { page: 1, limit: 20, mode: 'AI' });
    expect(api.apiRequest).toHaveBeenLastCalledWith('/matches?page=1&limit=20&mode=AI', { accessToken: 'access-1' });

    await getMatchHistory('access-1', { page: 1, limit: 20, mode: 'ONLINE', opponent: ' Bob ' });
    expect(api.apiRequest).toHaveBeenLastCalledWith('/matches?page=1&limit=20&mode=ONLINE&opponent=Bob', {
      accessToken: 'access-1',
    });
  });

  it('loads match details by encoded id', async () => {
    await getMatchDetail('access-1', 'match/1');

    expect(api.apiRequest).toHaveBeenCalledWith('/matches/match%2F1', { accessToken: 'access-1' });
  });

  it('posts AI match completion payload to /matches/ai with POST and bearer token', async () => {
    api.apiRequest.mockResolvedValueOnce({ id: 'ai-match-1' });
    const payload = {
      clientMatchId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      aiDifficulty: 'medium' as const,
      startedAt: '2026-12-01T10:00:00.000Z',
      finishedAt: '2026-12-01T10:05:00.000Z',
      result: 'win' as const,
      you: {
        shots: 2,
        hits: 1,
        misses: 1,
        shipStats: [{ shipSize: 1, count: 1 }],
        board: { version: 1 as const, fieldSize: 10, cells: [], ships: [] },
      },
      ai: {
        shots: 1,
        hits: 0,
        misses: 1,
        shipStats: [{ shipSize: 1, count: 0 }],
        board: { version: 1 as const, fieldSize: 10, cells: [], ships: [] },
      },
    };

    const result = await reportAiMatch('access-ai', payload);
    expect(result).toEqual({ id: 'ai-match-1' });
    expect(api.apiRequest).toHaveBeenCalledWith('/matches/ai', {
      method: 'POST',
      accessToken: 'access-ai',
      body: payload,
    });
  });
});
