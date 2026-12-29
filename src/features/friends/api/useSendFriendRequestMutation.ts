import { useAuthorizedRequest } from '@/features/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { SendFriendRequestInput } from '../model';

import { FRIENDS_QUERY_KEY } from '../model';
import { sendFriendRequest } from './friendsApi';

export function useSendFriendRequestMutation() {
  const queryClient = useQueryClient();
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: (input: SendFriendRequestInput) =>
      authorizedRequest((accessToken) => sendFriendRequest(accessToken, input)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY }),
  });
}
