import type { BattleInviteView } from '@seabattle/game-protocol';
import type { QueryClient } from '@tanstack/react-query';

import { updateBattleInvitesCache } from './updateBattleInvitesCache';

const MAX_CACHED_OUTGOING = 20;

export function applyOutgoingBattleInvite(queryClient: QueryClient, invite: BattleInviteView): void {
  updateBattleInvitesCache(queryClient, (current) => {
    const merged: Record<string, BattleInviteView> = { ...current.outgoing, [invite.id]: invite };
    const entries = Object.entries(merged);
    if (entries.length <= MAX_CACHED_OUTGOING) {
      return { ...current, outgoing: merged };
    }

    const newestFirst = entries
      .toSorted(([, left], [, right]) => {
        const cmp = right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id);
        return cmp;
      })
      .slice(0, MAX_CACHED_OUTGOING);

    const outgoing: Record<string, BattleInviteView> = {};
    for (const [id, entry] of newestFirst) {
      outgoing[id] = entry;
    }

    return { ...current, outgoing };
  });
}
