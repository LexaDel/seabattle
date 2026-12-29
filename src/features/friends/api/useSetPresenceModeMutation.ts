import { AUTH_ME_QUERY_KEY, useAuthorizedRequest, type AuthUser } from '@/features/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { PresenceMode } from '../model';

import { FRIENDS_QUERY_KEY } from '../model';
import { setPresenceMode } from './friendsApi';

export function useSetPresenceModeMutation() {
  const queryClient = useQueryClient();
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: (mode: PresenceMode) => authorizedRequest((accessToken) => setPresenceMode(accessToken, mode)),
    onSuccess: (data) => {
      queryClient.setQueryData<AuthUser>(AUTH_ME_QUERY_KEY, (current) =>
        current != null ? { ...current, presenceMode: data.mode } : current,
      );
      return queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY });
    },
  });
}
