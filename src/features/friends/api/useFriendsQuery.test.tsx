import { useAuthStore } from '@/features/auth/model/authStore';
import { QueryTestProvider, TEST_TOKENS, seedAuthTokens } from '@/test/authTestUtils';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendsOverview } from '../model';

import { getFriends } from './friendsApi';
import { useFriendsQuery } from './useFriendsQuery';

const OVERVIEW: FriendsOverview = {
  friends: [{ userId: 'friend-1', displayName: 'Alice', online: true }],
  incoming: [],
  outgoing: [],
};

vi.mock('./friendsApi', () => ({ getFriends: vi.fn() }));

describe('useFriendsQuery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    seedAuthTokens(TEST_TOKENS);
  });

  it('loads the friends overview with the access token', async () => {
    vi.mocked(getFriends).mockResolvedValue(OVERVIEW);
    const { result } = renderHook(() => useFriendsQuery(), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.data).toEqual(OVERVIEW);
    });
    expect(getFriends).toHaveBeenCalledWith(TEST_TOKENS.accessToken);
  });

  it('does not load friends while logged out', () => {
    useAuthStore.getState().clearTokens();
    const { result } = renderHook(() => useFriendsQuery(), { wrapper: QueryTestProvider });

    expect(result.current.fetchStatus).toBe('idle');
    expect(getFriends).not.toHaveBeenCalled();
  });
});
