import { useAuthorizedRequest, useAuthTokens } from '@/features/auth';
import { useQuery } from '@tanstack/react-query';

import { FRIENDS_QUERY_KEY } from '../model';
import { getFriends } from './friendsApi';

export function useFriendsQuery() {
  const authorizedRequest = useAuthorizedRequest();
  const { tokens } = useAuthTokens();

  return useQuery({
    queryKey: FRIENDS_QUERY_KEY,
    queryFn: () => authorizedRequest((accessToken) => getFriends(accessToken)),
    enabled: tokens !== null,
  });
}
