import type { RatingListParams } from './types';

import { RATING_PAGE_LIMIT } from './constants';

export function normalizeRatingListParams(params: RatingListParams): RatingListParams {
  const page = Number.isInteger(params.page) && params.page >= 1 ? params.page : 1;
  const limit =
    Number.isInteger(params.limit) && params.limit >= 1 && params.limit <= RATING_PAGE_LIMIT
      ? params.limit
      : RATING_PAGE_LIMIT;

  const normalized: RatingListParams = { page, limit };

  if (params.period !== undefined) {
    normalized.period = params.period;
  }

  return normalized;
}
