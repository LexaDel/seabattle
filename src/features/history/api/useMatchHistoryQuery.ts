import { useAuthorizedRequest, useAuthTokens } from '@/features/auth';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { MatchListFilters } from '../model';

import { historyListQueryKey } from '../model';
import { getMatchHistory } from './historyApi';

export function useMatchHistoryQuery(filters: MatchListFilters) {
  const authorizedRequest = useAuthorizedRequest();
  const { tokens } = useAuthTokens();

  return useQuery({
    queryKey: historyListQueryKey(filters),
    queryFn: () => authorizedRequest((accessToken) => getMatchHistory(accessToken, filters)),
    enabled: tokens !== null,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}
