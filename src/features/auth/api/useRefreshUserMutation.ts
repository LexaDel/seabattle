import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getAuthTokens } from '../model/authStore';
import { getMe } from './authApi';
import { useAuthorizedRequest } from './useAuthorizedRequest';
import { AUTH_ME_QUERY_KEY } from './useMeQuery';

export function useRefreshUserMutation() {
  const queryClient = useQueryClient();
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: async () => {
      if (getAuthTokens() === null) {
        return null;
      }

      return authorizedRequest((accessToken) => getMe(accessToken));
    },
    onSuccess: (user) => {
      if (user !== null) {
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, user);
      }
    },
  });
}
