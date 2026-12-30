import type { MatchListFilters } from './types';

export function normalizeMatchListFilters(filters: MatchListFilters): MatchListFilters {
  const normalized: MatchListFilters = {
    page: filters.page,
    limit: filters.limit,
  };

  if (filters.result !== undefined) {
    normalized.result = filters.result;
  }

  if (filters.mode !== undefined) {
    normalized.mode = filters.mode;
  }

  const opponent = filters.opponent?.trim();

  if (opponent !== undefined && opponent.length > 0) {
    normalized.opponent = opponent;
  }

  if (filters.from !== undefined) {
    normalized.from = filters.from;
  }

  if (filters.to !== undefined) {
    normalized.to = filters.to;
  }

  return normalized;
}
