import { useAuthStore } from '@/features/auth/model/authStore';
import { ApiError } from '@/shared/api';
import { QueryTestProvider, TEST_TOKENS, seedAuthTokens } from '@/test/authTestUtils';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MatchListFilters, MatchListResult } from '../model';

import { getMatchHistory } from './historyApi';
import { useMatchHistoryQuery } from './useMatchHistoryQuery';

const RESULT: MatchListResult = {
  items: [],
  pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
};

const FILTERS: MatchListFilters = { page: 1, limit: 20 };

vi.mock('./historyApi', () => ({ getMatchHistory: vi.fn() }));

describe('useMatchHistoryQuery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    seedAuthTokens(TEST_TOKENS);
  });

  it('loads match history with the access token and filters', async () => {
    vi.mocked(getMatchHistory).mockResolvedValue(RESULT);
    const { result } = renderHook(() => useMatchHistoryQuery(FILTERS), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.data).toEqual(RESULT);
    });
    expect(getMatchHistory).toHaveBeenCalledWith(TEST_TOKENS.accessToken, FILTERS);
  });

  it('does not load match history while logged out', () => {
    useAuthStore.getState().clearTokens();
    const { result } = renderHook(() => useMatchHistoryQuery(FILTERS), { wrapper: QueryTestProvider });

    expect(result.current.fetchStatus).toBe('idle');
    expect(getMatchHistory).not.toHaveBeenCalled();
  });

  it('keeps previous filters data while next page is fetching so pagination stays mounted', async () => {
    const firstResult: MatchListResult = { ...RESULT };
    const secondResult: MatchListResult = {
      items: [],
      pagination: { page: 2, limit: 20, total: 40, totalPages: 2 },
    };
    let resolveSecond!: (value: MatchListResult) => void;
    const secondPromise = new Promise<MatchListResult>((resolve) => {
      resolveSecond = resolve;
    });

    vi.mocked(getMatchHistory).mockImplementation((_token, filters) =>
      filters.page === 1 ? Promise.resolve(firstResult) : secondPromise,
    );

    const { result, rerender } = renderHook(({ page }: { page: number }) => useMatchHistoryQuery({ page, limit: 20 }), {
      initialProps: { page: 1 },
      wrapper: QueryTestProvider,
    });

    await waitFor(() => {
      expect(result.current.data).toEqual(firstResult);
    });

    rerender({ page: 2 });

    expect(result.current.data).toEqual(firstResult);
    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.isLoading).toBe(false);

    resolveSecond(secondResult);

    await waitFor(() => {
      expect(result.current.data).toEqual(secondResult);
    });
  });

  it('exposes error state and recovers via refetch', async () => {
    vi.mocked(getMatchHistory).mockRejectedValueOnce(new ApiError('Network down', 0)).mockResolvedValueOnce(RESULT);
    const { result } = renderHook(() => useMatchHistoryQuery(FILTERS), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.error).not.toBeNull();
    });
    expect(result.current.data).toBeUndefined();

    await result.current.refetch();

    await waitFor(() => {
      expect(result.current.data).toEqual(RESULT);
    });
    expect(result.current.error).toBeNull();
    expect(getMatchHistory).toHaveBeenCalledTimes(2);
  });
});
