import { describe, expect, it } from 'vitest';

import type { ExtendedStatsPeriod } from './types';

import { normalizeExtendedStatsParams } from './extendedStatsParams';
import { EXTENDED_STATS_SUPPORTED_PERIODS, isExtendedStatsPeriod } from './extendedStatsPeriod';
import { EXTENDED_STATS_QUERY_KEY, extendedStatsQueryKey } from './queryKeys';

describe('extended stats model', () => {
  it('exposes only backend-supported periods and validates untrusted values with a type guard', () => {
    expect(EXTENDED_STATS_SUPPORTED_PERIODS).toEqual(['all']);
    expect(isExtendedStatsPeriod('all')).toBe(true);

    for (const unsupported of ['week', 'month', '7d', '30d', 'season', 'ALL', '', undefined, null, 0, ['all'], {}]) {
      expect(isExtendedStatsPeriod(unsupported)).toBe(false);
    }
  });

  it('normalizes params to backend-supported all period only', () => {
    expect(normalizeExtendedStatsParams()).toEqual({});
    expect(normalizeExtendedStatsParams({})).toEqual({});
    expect(normalizeExtendedStatsParams({ period: 'all' })).toEqual({ period: 'all' });
    expect(normalizeExtendedStatsParams({ period: 'week' as ExtendedStatsPeriod })).toEqual({});
    expect(normalizeExtendedStatsParams({ period: null as unknown as ExtendedStatsPeriod })).toEqual({});
  });

  it('builds query keys from normalized params', () => {
    expect(EXTENDED_STATS_QUERY_KEY).toEqual(['profile', 'extended-stats']);
    expect(extendedStatsQueryKey()).toEqual(['profile', 'extended-stats', {}]);
    expect(extendedStatsQueryKey({ period: 'all' })).toEqual(['profile', 'extended-stats', { period: 'all' }]);
    expect(extendedStatsQueryKey({ period: 'month' as ExtendedStatsPeriod })).toEqual(extendedStatsQueryKey());
  });
});
