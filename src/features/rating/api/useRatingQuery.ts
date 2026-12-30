import { useAuthorizedRequest, useAuthTokens } from '@/features/auth';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { RatingListParams } from '../model';

import { normalizeRatingListParams, ratingListQueryKey } from '../model';
import { getRating } from './ratingApi';

export function useRatingQuery(params: RatingListParams) {
  const authorizedRequest = useAuthorizedRequest();
  const { tokens } = useAuthTokens();
  const normalized = normalizeRatingListParams(params);

  return useQuery({
    queryKey: ratingListQueryKey(normalized),
    queryFn: () => authorizedRequest((accessToken) => getRating(accessToken, normalized)),
    enabled: tokens !== null,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}
