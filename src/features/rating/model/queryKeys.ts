import type { RatingListParams } from './types';

import { normalizeRatingListParams } from './ratingListParams';

export const RATING_QUERY_KEY = ['rating'] as const;

export function ratingListQueryKey(params: RatingListParams) {
  return [...RATING_QUERY_KEY, 'list', normalizeRatingListParams(params)] as const;
}
