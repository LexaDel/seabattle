import type { MatchListFilters } from './types';

import { normalizeMatchListFilters } from './matchListFilters';

export const HISTORY_QUERY_KEY = ['matches'] as const;

export function historyListQueryKey(filters: MatchListFilters) {
  return [...HISTORY_QUERY_KEY, normalizeMatchListFilters(filters)] as const;
}

export function historyDetailQueryKey(id: string) {
  return [...HISTORY_QUERY_KEY, 'detail', id] as const;
}
