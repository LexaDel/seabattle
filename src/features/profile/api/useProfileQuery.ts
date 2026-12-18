import { useAuthorizedRequest } from '@/features/auth';
import { useQuery } from '@tanstack/react-query';

import { getMyStats } from './profileApi';

export const PROFILE_STATS_QUERY_KEY = ['profile', 'stats'] as const;

export function useProfileQuery() {
  const authorizedRequest = useAuthorizedRequest();

  return useQuery({
    queryKey: PROFILE_STATS_QUERY_KEY,
    queryFn: () => authorizedRequest((accessToken) => getMyStats(accessToken)),
    staleTime: 0,
  });
}
