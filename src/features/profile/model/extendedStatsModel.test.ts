import { describe, expect, it } from 'vitest';

import type { ExtendedStatsPeriod } from './types';

import { normalizeExtendedStatsParams } from './extendedStatsParams';
import { EXTENDED_STATS_QUERY_KEY, extendedStatsQueryKey } from './queryKeys';

describe('extended stats model', () => {
  it('normalizes params to backend-supported all period only', () => {
    expect(normalizeExtendedStatsParams()).toEqual({});
    expect(normalizeExtendedStatsParams({})).toEqual({});
    expect(normalizeExtendedStatsParams({ period: 'all' })).toEqual({ period: 'all' });
    expect(normalizeExtendedStatsParams({ period: 'week' as ExtendedStatsPeriod })).toEqual({});
  });

  it('builds query keys from normalized params', () => {
    expect(EXTENDED_STATS_QUERY_KEY).toEqual(['profile', 'extended-stats']);
    expect(extendedStatsQueryKey()).toEqual(['profile', 'extended-stats', {}]);
    expect(extendedStatsQueryKey({ period: 'all' })).toEqual(['profile', 'extended-stats', { period: 'all' }]);
    expect(extendedStatsQueryKey({ period: 'month' as ExtendedStatsPeriod })).toEqual(extendedStatsQueryKey());
  });
});
