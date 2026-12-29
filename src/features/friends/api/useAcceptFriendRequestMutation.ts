import { useAuthorizedRequest } from '@/features/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { FRIENDS_QUERY_KEY } from '../model';
import { acceptFriendRequest } from './friendsApi';

export function useAcceptFriendRequestMutation() {
  const queryClient = useQueryClient();
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: (requestId: string) => authorizedRequest((accessToken) => acceptFriendRequest(accessToken, requestId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY }),
  });
}
