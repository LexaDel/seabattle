import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ExtendedStats, ExtendedStatsPeriod } from '../model';

const api = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock('@/shared/api', () => ({
  apiRequest: api.apiRequest,
}));

import { buildExtendedStatsQuery, getExtendedStats, getMyStats } from './profileApi';

const STATS: ExtendedStats = {
  matches: 2,
  wins: 1,
  losses: 1,
  winRate: 0.5,
  avgAccuracy: 0.4,
  currentStreak: { result: 'loss', length: 1 },
  bestStreak: { result: 'win', length: 1 },
  matchesByDay: [{ date: '2026-12-20', count: 2 }],
  shipsSunk: { '1': 4, '2': 2, '3': 1, '4': 0 },
  previousPeriod: null,
};

describe('profileApi', () => {
  beforeEach(() => {
    api.apiRequest.mockReset();
    api.apiRequest.mockResolvedValue(STATS);
  });

  it('requests legacy profile stats with access token', async () => {
    api.apiRequest.mockResolvedValueOnce({ wins: 3, losses: 1 });

    await getMyStats('access-token-1');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/me/stats', { accessToken: 'access-token-1' });
  });

  it('builds extended stats query only for supported period', () => {
    expect(buildExtendedStatsQuery()).toBe('');
    expect(buildExtendedStatsQuery({})).toBe('');
    expect(buildExtendedStatsQuery({ period: 'all' })).toBe('period=all');
    expect(buildExtendedStatsQuery({ period: '30d' as ExtendedStatsPeriod })).toBe('');
  });

  it('requests extended stats without period by default and with period=all explicitly', async () => {
    await expect(getExtendedStats('access-token-2')).resolves.toEqual(STATS);
    expect(api.apiRequest).toHaveBeenNthCalledWith(1, '/auth/me/stats/extended', {
      accessToken: 'access-token-2',
    });

    await getExtendedStats('access-token-2', { period: 'all' });
    expect(api.apiRequest).toHaveBeenNthCalledWith(2, '/auth/me/stats/extended?period=all', {
      accessToken: 'access-token-2',
    });
  });

  it('omits unsupported runtime period so backend does not return UNSUPPORTED_PERIOD', async () => {
    await getExtendedStats('access-token-3', { period: 'season' as ExtendedStatsPeriod });

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/me/stats/extended', {
      accessToken: 'access-token-3',
    });
  });
});
