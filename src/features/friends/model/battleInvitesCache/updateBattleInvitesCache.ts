import type { QueryClient } from '@tanstack/react-query';

import type { BattleInvitesCache } from '../types';

import { BATTLE_INVITES_QUERY_KEY } from './battleInvitesQueryKey';
import { EMPTY_BATTLE_INVITES_CACHE } from './emptyBattleInvitesCache';

function isBattleInvitesCache(value: unknown): value is BattleInvitesCache {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const cache = value as Partial<BattleInvitesCache>;

  return (
    typeof cache.incoming === 'object' &&
    cache.incoming !== null &&
    typeof cache.outgoing === 'object' &&
    cache.outgoing !== null
  );
}

export function updateBattleInvitesCache(
  queryClient: QueryClient,
  update: (current: BattleInvitesCache) => BattleInvitesCache,
): void {
  queryClient.setQueryData<BattleInvitesCache>(BATTLE_INVITES_QUERY_KEY, (current) => {
    const safeCurrent = isBattleInvitesCache(current) ? current : EMPTY_BATTLE_INVITES_CACHE;
    return update(safeCurrent);
  });
}
