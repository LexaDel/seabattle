import { useAuthorizedRequest, useAuthTokens } from '@/features/auth';
import { useQuery } from '@tanstack/react-query';

import { historyDetailQueryKey } from '../model';
import { getMatchDetail } from './historyApi';

export function useMatchDetailQuery(matchId: string) {
  const authorizedRequest = useAuthorizedRequest();
  const { tokens } = useAuthTokens();

  return useQuery({
    queryKey: historyDetailQueryKey(matchId),
    queryFn: () => authorizedRequest((accessToken) => getMatchDetail(accessToken, matchId)),
    enabled: tokens !== null && matchId.length > 0,
    staleTime: 0,
  });
}
