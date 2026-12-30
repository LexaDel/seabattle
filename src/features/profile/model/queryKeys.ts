import type { ExtendedStatsParams } from './types';

import { normalizeExtendedStatsParams } from './extendedStatsParams';

export const EXTENDED_STATS_QUERY_KEY = ['profile', 'extended-stats'] as const;

export function extendedStatsQueryKey(params: ExtendedStatsParams = {}) {
  return [...EXTENDED_STATS_QUERY_KEY, normalizeExtendedStatsParams(params)] as const;
}
