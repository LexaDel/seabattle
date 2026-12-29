import { useAuthorizedRequest } from '@/features/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { FRIENDS_QUERY_KEY } from '../model';
import { declineFriendRequest } from './friendsApi';

export function useDeclineFriendRequestMutation() {
  const queryClient = useQueryClient();
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: (requestId: string) => authorizedRequest((accessToken) => declineFriendRequest(accessToken, requestId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY }),
  });
}
