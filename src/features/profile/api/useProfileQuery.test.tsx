import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { QueryTestProvider } from '../../../test/authTestUtils';
import { getMyStats } from './profileApi';
import { useProfileQuery } from './useProfileQuery';

vi.mock('./profileApi', () => ({ getMyStats: vi.fn() }));
vi.mock('../../auth/api/useAuthorizedRequest', () => ({
  useAuthorizedRequest: () => (request: (accessToken: string) => Promise<unknown>) => request('access-token'),
}));

describe('useProfileQuery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('loads statistics with the access token', async () => {
    vi.mocked(getMyStats).mockResolvedValue({ wins: 4, losses: 2 });
    const { result } = renderHook(() => useProfileQuery(), { wrapper: QueryTestProvider });

    await waitFor(() => {
      expect(result.current.data).toEqual({ wins: 4, losses: 2 });
    });
    expect(getMyStats).toHaveBeenCalledWith('access-token');
  });
});
