import type { ExtendedStatsParams } from './types';

export function normalizeExtendedStatsParams(params: ExtendedStatsParams = {}): ExtendedStatsParams {
  if (params.period === 'all') {
    return { period: 'all' };
  }

  return {};
}
