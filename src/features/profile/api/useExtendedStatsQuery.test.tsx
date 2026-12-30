import { useAuthStore } from '@/features/auth/model/authStore';
import { ApiError } from '@/shared/api';
import { QueryTestProvider, TEST_TOKENS, seedAuthTokens } from '@/test/authTestUtils';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ExtendedStats, ExtendedStatsPeriod } from '../model';

import { getExtendedStats } from './profileApi';
import { useExtendedStatsQuery } from './useExtendedStatsQuery';

const STATS: ExtendedStats = {
  matches: 5,
  wins: 3,
  losses: 2,
  winRate: 0.6,
  avgAccuracy: 0.45,
  currentStreak: { result: 'win', length: 2 },
  bestStreak: { result: 'win', length: 3 },
  matchesByDay: [{ date: '2026-12-21', count: 5 }],
  shipsSunk: { '1': 8, '2': 4, '3': 2, '4': 1 },
  previousPeriod: null,
};

vi.mock('./profileApi', () => ({ getExtendedStats: vi.fn() }));

describe('useExtendedStatsQuery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    seedAuthTokens(TEST_TOKENS);
  });

  it('loads extended stats with the access token and default params', async () => {
    vi.mocked(getExtendedStats).mockResolvedValue(STATS);
    const { result } = renderHook(() => useExtendedStatsQuery(), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.data).toEqual(STATS);
    });
    expect(getExtendedStats).toHaveBeenCalledWith(TEST_TOKENS.accessToken, {});
  });

  it('passes supported period=all when explicitly requested', async () => {
    vi.mocked(getExtendedStats).mockResolvedValue(STATS);
    const { result } = renderHook(() => useExtendedStatsQuery({ period: 'all' }), {
      wrapper: QueryTestProvider,
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(STATS);
    });
    expect(getExtendedStats).toHaveBeenCalledWith(TEST_TOKENS.accessToken, { period: 'all' });
  });

  it('normalizes unsupported runtime period param before calling API and using query key', async () => {
    vi.mocked(getExtendedStats).mockResolvedValue(STATS);
    const { result } = renderHook(() => useExtendedStatsQuery({ period: 'week' as ExtendedStatsPeriod }), {
      wrapper: QueryTestProvider,
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(STATS);
    });
    expect(getExtendedStats).toHaveBeenCalledWith(TEST_TOKENS.accessToken, {});
  });

  it('does not request extended stats while logged out', () => {
    useAuthStore.getState().clearTokens();
    const { result } = renderHook(() => useExtendedStatsQuery(), { wrapper: QueryTestProvider });

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.isLoading).toBe(false);
    expect(getExtendedStats).not.toHaveBeenCalled();
  });

  it('exposes error state and recovers via refetch', async () => {
    vi.mocked(getExtendedStats).mockRejectedValueOnce(new ApiError('Network down', 0)).mockResolvedValueOnce(STATS);
    const { result } = renderHook(() => useExtendedStatsQuery(), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.error).not.toBeNull();
    });

    await result.current.refetch();

    await waitFor(() => {
      expect(result.current.data).toEqual(STATS);
    });
    expect(result.current.error).toBeNull();
    expect(getExtendedStats).toHaveBeenCalledTimes(2);
  });
});
