import type { ExtendedStatsPeriod } from './types';

export const EXTENDED_STATS_SUPPORTED_PERIODS = ['all'] as const satisfies readonly ExtendedStatsPeriod[];

export function isExtendedStatsPeriod(value: unknown): value is ExtendedStatsPeriod {
  return typeof value === 'string' && (EXTENDED_STATS_SUPPORTED_PERIODS as readonly string[]).includes(value);
}
