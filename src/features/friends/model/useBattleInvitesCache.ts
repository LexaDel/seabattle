import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import type { BattleInvitesCache } from './types';

import { BATTLE_INVITES_QUERY_KEY, EMPTY_BATTLE_INVITES_CACHE } from './battleInvitesCache';

function isBattleInvitesCache(value: unknown): value is BattleInvitesCache {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<BattleInvitesCache>;
  return (
    typeof candidate.incoming === 'object' &&
    candidate.incoming !== null &&
    typeof candidate.outgoing === 'object' &&
    candidate.outgoing !== null
  );
}

export function useBattleInvitesCache(): BattleInvitesCache {
  const queryClient = useQueryClient();

  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      queryClient.getQueryCache().subscribe((event) => {
        const key = event.query.queryKey;
        if (key.length === 1 && key[0] === BATTLE_INVITES_QUERY_KEY[0]) {
          onStoreChange();
        }
      }),
    [queryClient],
  );

  const getSnapshot = useCallback(() => {
    const cached = queryClient.getQueryData<BattleInvitesCache>(BATTLE_INVITES_QUERY_KEY);
    return isBattleInvitesCache(cached) ? cached : EMPTY_BATTLE_INVITES_CACHE;
  }, [queryClient]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
