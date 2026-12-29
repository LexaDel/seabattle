import type { QueryClient } from '@tanstack/react-query';

import { updateFriendsCache } from './updateFriendsCache';

export function removeFriendFromCache(queryClient: QueryClient, friendId: string): void {
  updateFriendsCache(queryClient, (overview) => {
    const friends = overview.friends.filter((friend) => friend.userId !== friendId);

    if (friends.length === overview.friends.length) {
      return overview;
    }

    return { ...overview, friends };
  });
}
