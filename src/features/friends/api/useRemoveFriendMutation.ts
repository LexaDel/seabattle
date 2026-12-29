import { useAuthorizedRequest } from '@/features/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { FRIENDS_QUERY_KEY } from '../model';
import { removeFriend } from './friendsApi';

export function useRemoveFriendMutation() {
  const queryClient = useQueryClient();
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: (friendId: string) => authorizedRequest((accessToken) => removeFriend(accessToken, friendId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY }),
  });
}
