import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock('@/shared/api', () => ({
  apiRequest: api.apiRequest,
}));

import { buildRatingQuery, getRating } from './ratingApi';

describe('ratingApi', () => {
  beforeEach(() => {
    api.apiRequest.mockReset();
    api.apiRequest.mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
      me: { ranked: false, rank: null, rating: null, wins: 0, losses: 0, matchesPlayed: 0 },
    });
  });

  it('builds query without period by default and with supported all period explicitly', () => {
    expect(buildRatingQuery({ page: 1, limit: 100 })).toBe('page=1&limit=100');
    expect(buildRatingQuery({ page: 2, limit: 50, period: 'all' })).toBe('page=2&limit=50&period=all');
  });

  it('normalizes invalid pagination parameters before requesting', () => {
    expect(buildRatingQuery({ page: -1, limit: 0 })).toBe('page=1&limit=100');
  });

  it('requests rating leaderboard with access token and normalized params', async () => {
    await getRating('access-token-1', { page: 3, limit: 100 });

    expect(api.apiRequest).toHaveBeenCalledWith('/rating?page=3&limit=100', { accessToken: 'access-token-1' });
  });

  it('sends only period=all when explicitly provided', async () => {
    await getRating('access-token-1', { page: 1, limit: 20, period: 'all' });

    expect(api.apiRequest).toHaveBeenCalledWith('/rating?page=1&limit=20&period=all', {
      accessToken: 'access-token-1',
    });
  });
});
