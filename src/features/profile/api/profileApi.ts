import { apiRequest } from '@/shared/api';

import type { ExtendedStats, ExtendedStatsParams, ProfileStats } from '../model';

import { normalizeExtendedStatsParams } from '../model';

export function getMyStats(accessToken: string): Promise<ProfileStats> {
  return apiRequest('/auth/me/stats', { accessToken });
}

export function buildExtendedStatsQuery(params: ExtendedStatsParams = {}): string {
  const normalized = normalizeExtendedStatsParams(params);
  const searchParams = new URLSearchParams();

  if (normalized.period !== undefined) {
    searchParams.set('period', normalized.period);
  }

  return searchParams.toString();
}

export function getExtendedStats(accessToken: string, params: ExtendedStatsParams = {}): Promise<ExtendedStats> {
  const query = buildExtendedStatsQuery(params);
  const path = query.length > 0 ? `/auth/me/stats/extended?${query}` : '/auth/me/stats/extended';

  return apiRequest(path, { accessToken });
}
