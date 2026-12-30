export { buildExtendedStatsQuery, getExtendedStats, useExtendedStatsQuery, useProfileQuery } from './api';
export {
  EXTENDED_STATS_QUERY_KEY,
  EXTENDED_STATS_SUPPORTED_PERIODS,
  extendedStatsQueryKey,
  getWinRate,
  isExtendedStatsPeriod,
  normalizeExtendedStatsParams,
} from './model';
export type { ExtendedStats, ExtendedStatsParams, ExtendedStatsPeriod, ProfileStats, StreakView } from './model';
export { ExtendedStatsContent, ExtendedStatsKpi } from './ui';
