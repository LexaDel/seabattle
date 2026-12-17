import { useQuery } from '@tanstack/react-query';

import { useAuthTokens } from '../model/useAuthTokens';
import { getMe } from './authApi';
import { useAuthorizedRequest } from './useAuthorizedRequest';

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export function useMeQuery() {
  const { tokens } = useAuthTokens();
  const authorizedRequest = useAuthorizedRequest();

  return useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: () => authorizedRequest((accessToken) => getMe(accessToken)),
    enabled: tokens !== null,
    staleTime: Infinity,
  });
}
