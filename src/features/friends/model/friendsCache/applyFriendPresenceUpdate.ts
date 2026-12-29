import type { FriendsPresenceUpdatedPayload } from '@seabattle/game-protocol';
import type { QueryClient } from '@tanstack/react-query';

import { updateFriendsCache } from './updateFriendsCache';

export function applyFriendPresenceUpdate(queryClient: QueryClient, payload: FriendsPresenceUpdatedPayload): void {
  updateFriendsCache(queryClient, (overview) => {
    const index = overview.friends.findIndex((friend) => friend.userId === payload.userId);

    if (index === -1) {
      return overview;
    }

    const friend = overview.friends[index];

    if (friend.online === payload.online) {
      return overview;
    }

    const friends = overview.friends.slice();
    friends[index] = { ...friend, online: payload.online };

    return { ...overview, friends };
  });
}
