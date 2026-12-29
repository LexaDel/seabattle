import { useAuthorizedRequest } from '@/features/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { FRIENDS_QUERY_KEY, removeFriendFromCache } from '../model';
import { removeFriend } from './friendsApi';

export function useRemoveFriendMutation() {
  const queryClient = useQueryClient();
  const authorizedRequest = useAuthorizedRequest();

  return useMutation({
    mutationFn: (friendId: string) => authorizedRequest((accessToken) => removeFriend(accessToken, friendId)),
    onSuccess: (_data, friendId) => {
      removeFriendFromCache(queryClient, friendId);
      return queryClient.invalidateQueries({ queryKey: FRIENDS_QUERY_KEY });
    },
  });
}
