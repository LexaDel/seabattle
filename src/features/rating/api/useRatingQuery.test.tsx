import { useAuthStore } from '@/features/auth/model/authStore';
import { ApiError } from '@/shared/api';
import { QueryTestProvider, TEST_TOKENS, seedAuthTokens } from '@/test/authTestUtils';
import { makeRatingListResult } from '@/test/fixtures';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RatingListResult } from '../model';

import { getRating } from './ratingApi';
import { useRatingQuery } from './useRatingQuery';

const RESULT: RatingListResult = makeRatingListResult();
const PARAMS = { page: 1, limit: 100 };

vi.mock('./ratingApi', () => ({ getRating: vi.fn() }));

describe('useRatingQuery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    seedAuthTokens(TEST_TOKENS);
  });

  it('loads rating with the access token and normalized params', async () => {
    vi.mocked(getRating).mockResolvedValue(RESULT);
    const { result } = renderHook(() => useRatingQuery(PARAMS), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.data).toEqual(RESULT);
    });
    expect(getRating).toHaveBeenCalledWith(TEST_TOKENS.accessToken, PARAMS);
  });

  it('does not request rating while logged out', () => {
    useAuthStore.getState().clearTokens();
    const { result } = renderHook(() => useRatingQuery(PARAMS), { wrapper: QueryTestProvider });

    expect(result.current.fetchStatus).toBe('idle');
    expect(getRating).not.toHaveBeenCalled();
  });

  it('keeps previous page data while the next page is loading so the UI does not collapse', async () => {
    const firstResult: RatingListResult = makeRatingListResult();
    const secondResult: RatingListResult = {
      ...firstResult,
      pagination: { page: 2, limit: 100, total: 150, totalPages: 2 },
    };
    let resolveSecond!: (value: RatingListResult) => void;
    const secondPromise = new Promise<RatingListResult>((resolve) => {
      resolveSecond = resolve;
    });

    vi.mocked(getRating).mockImplementation((_token, params) =>
      params.page === 1 ? Promise.resolve(firstResult) : secondPromise,
    );

    const { result, rerender } = renderHook(({ page }: { page: number }) => useRatingQuery({ page, limit: 100 }), {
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
    expect(result.current.isFetching).toBe(true);

    resolveSecond(secondResult);

    await waitFor(() => {
      expect(result.current.data).toEqual(secondResult);
    });
    expect(result.current.isPlaceholderData).toBe(false);
  });

  it('exposes error state and recovers via refetch', async () => {
    vi.mocked(getRating).mockRejectedValueOnce(new ApiError('Network down', 0)).mockResolvedValueOnce(RESULT);
    const { result } = renderHook(() => useRatingQuery(PARAMS), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.error).not.toBeNull();
    });

    await result.current.refetch();

    await waitFor(() => {
      expect(result.current.data).toEqual(RESULT);
    });
    expect(result.current.error).toBeNull();
    expect(getRating).toHaveBeenCalledTimes(2);
  });
});
