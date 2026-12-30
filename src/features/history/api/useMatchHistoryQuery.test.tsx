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
