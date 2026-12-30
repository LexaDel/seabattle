import { useAuthStore } from '@/features/auth/model/authStore';
import { QueryTestProvider, TEST_TOKENS, seedAuthTokens } from '@/test/authTestUtils';
import { makeMatchDetail } from '@/test/fixtures';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getMatchDetail } from './historyApi';
import { useMatchDetailQuery } from './useMatchDetailQuery';

const DETAIL = makeMatchDetail();

vi.mock('./historyApi', () => ({ getMatchDetail: vi.fn() }));

describe('useMatchDetailQuery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    seedAuthTokens(TEST_TOKENS);
  });

  it('loads match details with the access token', async () => {
    vi.mocked(getMatchDetail).mockResolvedValue(DETAIL);
    const { result } = renderHook(() => useMatchDetailQuery('match/1'), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.data).toEqual(DETAIL);
    });
    expect(getMatchDetail).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'match/1');
  });

  it('does not load details for an empty id', () => {
    const { result } = renderHook(() => useMatchDetailQuery(''), { wrapper: QueryTestProvider });

    expect(result.current.fetchStatus).toBe('idle');
    expect(getMatchDetail).not.toHaveBeenCalled();
  });

  it('does not load details while logged out', () => {
    useAuthStore.getState().clearTokens();
    const { result } = renderHook(() => useMatchDetailQuery('match-1'), { wrapper: QueryTestProvider });

    expect(result.current.fetchStatus).toBe('idle');
    expect(getMatchDetail).not.toHaveBeenCalled();
  });
});
