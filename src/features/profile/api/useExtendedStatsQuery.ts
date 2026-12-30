import { useAuthorizedRequest, useAuthTokens } from '@/features/auth';
import { useQuery } from '@tanstack/react-query';

import type { ExtendedStatsParams } from '../model';

import { extendedStatsQueryKey, normalizeExtendedStatsParams } from '../model';
import { getExtendedStats } from './profileApi';

export function useExtendedStatsQuery(params: ExtendedStatsParams = {}) {
  const authorizedRequest = useAuthorizedRequest();
  const { tokens } = useAuthTokens();
  const normalized = normalizeExtendedStatsParams(params);

  return useQuery({
    queryKey: extendedStatsQueryKey(normalized),
    queryFn: () => authorizedRequest((accessToken) => getExtendedStats(accessToken, normalized)),
    enabled: tokens !== null,
    staleTime: 0,
  });
}
