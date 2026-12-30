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
