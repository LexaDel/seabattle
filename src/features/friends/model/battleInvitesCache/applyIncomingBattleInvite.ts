import type { BattleInviteView } from '@seabattle/game-protocol';
import type { QueryClient } from '@tanstack/react-query';

import { updateBattleInvitesCache } from './updateBattleInvitesCache';

export function applyIncomingBattleInvite(queryClient: QueryClient, invite: BattleInviteView): void {
  updateBattleInvitesCache(queryClient, (current) => {
    if (invite.status === 'PENDING') {
      const existing = current.incoming[invite.id];
      if (existing !== undefined && existing.version > invite.version) {
        return current;
      }
    }

    const incoming = { ...current.incoming };

    if (invite.status === 'PENDING') {
      incoming[invite.id] = invite;
    } else {
      delete incoming[invite.id];
    }

    return { ...current, incoming };
  });
}
