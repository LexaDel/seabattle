import type { QueryClient } from '@tanstack/react-query';

import { updateBattleInvitesCache } from './updateBattleInvitesCache';

export function removeIncomingBattleInvite(queryClient: QueryClient, inviteId: string): void {
  updateBattleInvitesCache(queryClient, (current) => {
    if (!Object.hasOwn(current.incoming, inviteId)) {
      return current;
    }

    const incoming = { ...current.incoming };
    delete incoming[inviteId];

    return { ...current, incoming };
  });
}
