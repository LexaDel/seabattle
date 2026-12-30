import { apiRequest } from '@/shared/api';

import type { RatingListParams, RatingListResult } from '../model';

import { normalizeRatingListParams } from '../model';

export function buildRatingQuery(params: RatingListParams): string {
  const normalized = normalizeRatingListParams(params);
  const searchParams = new URLSearchParams();

  searchParams.set('page', String(normalized.page));
  searchParams.set('limit', String(normalized.limit));

  if (normalized.period !== undefined) {
    searchParams.set('period', normalized.period);
  }

  return searchParams.toString();
}

export function getRating(accessToken: string, params: RatingListParams): Promise<RatingListResult> {
  return apiRequest(`/rating?${buildRatingQuery(params)}`, { accessToken });
}
