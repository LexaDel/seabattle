import { apiRequest } from '@/shared/api';

import type { MatchDetail, MatchListFilters, MatchListResult, ReportAiMatchInput } from '../model';

import { normalizeMatchListFilters } from '../model';

function buildMatchHistoryQuery(filters: MatchListFilters): string {
  const normalized = normalizeMatchListFilters(filters);
  const params = new URLSearchParams();
  params.set('page', String(normalized.page));
  params.set('limit', String(normalized.limit));

  if (normalized.result !== undefined) {
    params.set('result', normalized.result);
  }

  if (normalized.mode !== undefined) {
    params.set('mode', normalized.mode);
  }

  if (normalized.opponent !== undefined) {
    params.set('opponent', normalized.opponent);
  }

  if (normalized.from !== undefined) {
    params.set('from', normalized.from);
  }

  if (normalized.to !== undefined) {
    params.set('to', normalized.to);
  }

  return params.toString();
}

export function getMatchHistory(accessToken: string, filters: MatchListFilters): Promise<MatchListResult> {
  return apiRequest(`/matches?${buildMatchHistoryQuery(filters)}`, { accessToken });
}

export function getMatchDetail(accessToken: string, matchId: string): Promise<MatchDetail> {
  return apiRequest(`/matches/${encodeURIComponent(matchId)}`, { accessToken });
}

export function reportAiMatch(accessToken: string, input: ReportAiMatchInput): Promise<{ id: string }> {
  return apiRequest('/matches/ai', { method: 'POST', accessToken, body: input });
}
