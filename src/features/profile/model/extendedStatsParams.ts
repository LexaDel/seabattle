import type { ExtendedStatsParams } from './types';

import { isExtendedStatsPeriod } from './extendedStatsPeriod';

export function normalizeExtendedStatsParams(params: ExtendedStatsParams = {}): ExtendedStatsParams {
  if (isExtendedStatsPeriod(params.period)) {
    return { period: params.period };
  }

  return {};
}
