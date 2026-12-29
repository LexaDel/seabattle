import type { QueryClient } from '@tanstack/react-query';

import type { FriendsOverview } from './friendsOverview';

import { FRIENDS_QUERY_KEY } from './friendsQueryKey';

function isFriendsOverview(value: unknown): value is FriendsOverview {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const overview = value as Partial<FriendsOverview>;

  return Array.isArray(overview.friends) && Array.isArray(overview.incoming) && Array.isArray(overview.outgoing);
}

export function updateFriendsCache(
  queryClient: QueryClient,
  update: (overview: FriendsOverview) => FriendsOverview,
): void {
  queryClient.setQueriesData<FriendsOverview>({ queryKey: FRIENDS_QUERY_KEY }, (current) => {
    if (!isFriendsOverview(current)) {
      return current;
    }

    return update(current);
  });
}
