import type { BattleInviteView } from '@seabattle/game-protocol';
import type { QueryClient } from '@tanstack/react-query';

import { updateBattleInvitesCache } from './updateBattleInvitesCache';

export function applyIncomingBattleInvite(queryClient: QueryClient, invite: BattleInviteView): void {
  updateBattleInvitesCache(queryClient, (current) => {
    const incoming = { ...current.incoming };

    if (invite.status === 'PENDING') {
      incoming[invite.id] = invite;
    } else {
      delete incoming[invite.id];
    }

    return { ...current, incoming };
  });
}
