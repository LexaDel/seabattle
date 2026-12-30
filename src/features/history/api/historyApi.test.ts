import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock('@/shared/api', () => ({
  apiRequest: api.apiRequest,
}));

import { getMatchDetail, getMatchHistory } from './historyApi';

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

  it('loads match details by encoded id', async () => {
    await getMatchDetail('access-1', 'match/1');

    expect(api.apiRequest).toHaveBeenCalledWith('/matches/match%2F1', { accessToken: 'access-1' });
  });
});
