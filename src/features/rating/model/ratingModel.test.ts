import { ApiError } from '@/shared/api';
import { makeRatingRow } from '@/test/fixtures';
import { describe, expect, it } from 'vitest';

import { RATING_PAGE_LIMIT } from './constants';
import { getRatingErrorMessage } from './errors';
import {
  getPageForRank,
  getPodiumMedal,
  getRankTone,
  isCurrentUserOnPage,
  splitLeaderboardItems,
} from './leaderboardView';
import { getRatingPaginationItems } from './pagination';
import { RATING_QUERY_KEY, ratingListQueryKey } from './queryKeys';
import { normalizeRatingListParams } from './ratingListParams';
import { formatRatingWinRate, getRatingWinRate } from './winRate';

describe('rating model', () => {
  it('normalizes page and limit to backend bounds and keeps optional period', () => {
    expect(normalizeRatingListParams({ page: 0, limit: 0 })).toEqual({ page: 1, limit: RATING_PAGE_LIMIT });
    expect(normalizeRatingListParams({ page: -3, limit: 101 })).toEqual({ page: 1, limit: RATING_PAGE_LIMIT });
    expect(normalizeRatingListParams({ page: 2.5, limit: Number.NaN })).toEqual({
      page: 1,
      limit: RATING_PAGE_LIMIT,
    });
    expect(normalizeRatingListParams({ page: 2, limit: 25, period: 'all' })).toEqual({
      page: 2,
      limit: 25,
      period: 'all',
    });
  });

  it('builds stable query keys from normalized params', () => {
    expect(ratingListQueryKey({ page: 0, limit: 0 })).toEqual(
      ratingListQueryKey({ page: 1, limit: RATING_PAGE_LIMIT }),
    );
    expect(ratingListQueryKey({ page: 2, limit: 100 })).toEqual([...RATING_QUERY_KEY, 'list', { page: 2, limit: 100 }]);
  });

  it('computes win rate ratio and formatted percentage without division by zero', () => {
    expect(getRatingWinRate(3, 4)).toBe(0.75);
    expect(getRatingWinRate(0, 10)).toBe(0);
    expect(getRatingWinRate(1, 0)).toBeNull();
    expect(getRatingWinRate(-1, 5)).toBeNull();
    expect(getRatingWinRate(Number.NaN, 5)).toBeNull();
    expect(getRatingWinRate(1, Number.POSITIVE_INFINITY)).toBeNull();

    expect(formatRatingWinRate(62, 100, 'ru')).toContain('62');
    expect(formatRatingWinRate(0, 0, 'ru')).toBe('—');
  });

  it('maps API and unknown errors to localized rating messages', () => {
    expect(getRatingErrorMessage(new ApiError('Network', 0))).toBe('rating.error.network');
    expect(getRatingErrorMessage(new ApiError('Network', 500, 'NETWORK_ERROR'))).toBe('rating.error.network');
    expect(getRatingErrorMessage(new ApiError('Unauthorized', 401))).toBe('rating.error.unauthorized');
    expect(getRatingErrorMessage(new ApiError('Verify', 403, 'EMAIL_NOT_VERIFIED'))).toBe(
      'rating.error.verificationRequired',
    );
    expect(getRatingErrorMessage(new ApiError('Bad request', 400))).toBe('rating.error.validation');
    expect(getRatingErrorMessage(new ApiError('Period', 400, 'UNSUPPORTED_PERIOD'))).toBe(
      'rating.error.unsupportedPeriod',
    );
    expect(getRatingErrorMessage(new ApiError('Limited', 429))).toBe('rating.error.rateLimited');
    expect(getRatingErrorMessage(new ApiError('Forbidden', 403))).toBe('rating.error.forbidden');
    expect(getRatingErrorMessage(new ApiError('Not found', 404))).toBe('rating.error.generic');
    expect(getRatingErrorMessage(new ApiError('Server', 500))).toBe('rating.error.generic');
    expect(getRatingErrorMessage(new Error('boom'))).toBe('rating.error.generic');
  });

  it('builds pagination items with ellipsis and boundary handling', () => {
    expect(getRatingPaginationItems(1, 0)).toEqual([]);
    expect(getRatingPaginationItems(1, -2)).toEqual([]);
    expect(getRatingPaginationItems(1, Number.NaN)).toEqual([]);
    expect(getRatingPaginationItems(1, 1)).toEqual([{ type: 'page', page: 1 }]);
    expect(getRatingPaginationItems(1, 2)).toEqual([
      { type: 'page', page: 1 },
      { type: 'page', page: 2 },
    ]);

    expect(getRatingPaginationItems(1, 10)).toEqual([
      { type: 'page', page: 1 },
      { type: 'page', page: 2 },
      { type: 'ellipsis', key: 'gap-2-10' },
      { type: 'page', page: 10 },
    ]);

    const middle = getRatingPaginationItems(5, 10);
    expect(middle).toContainEqual({ type: 'page', page: 4 });
    expect(middle).toContainEqual({ type: 'page', page: 6 });
    expect(middle[0]).toEqual({ type: 'page', page: 1 });

    const nearEnd = getRatingPaginationItems(10, 10);
    expect(nearEnd[nearEnd.length - 1]).toEqual({ type: 'page', page: 10 });
    expect(getRatingPaginationItems(99, 10)[0]).toEqual({ type: 'page', page: 1 });
    expect(getRatingPaginationItems(0, 10)[0]).toEqual({ type: 'page', page: 1 });
    expect(getRatingPaginationItems(Number.NaN, 5)).toContainEqual({ type: 'page', page: 1 });
  });

  it('resolves rank tones and podium medals', () => {
    expect(getRankTone(1)).toBe('1');
    expect(getRankTone(2)).toBe('2');
    expect(getRankTone(3)).toBe('3');
    expect(getRankTone(4)).toBe('default');

    expect(getPodiumMedal(1)).toBe('🥇');
    expect(getPodiumMedal(2)).toBe('🥈');
    expect(getPodiumMedal(3)).toBe('🥉');
    expect(getPodiumMedal(10)).toBe('🏅');
  });

  it('splits top-3 podium and remaining rows only on the first page', () => {
    const items = [
      makeRatingRow({ rank: 4, userId: 'u4' }),
      makeRatingRow({ rank: 1, userId: 'u1' }),
      makeRatingRow({ rank: 3, userId: 'u3' }),
      makeRatingRow({ rank: 2, userId: 'u2' }),
      makeRatingRow({ rank: 5, userId: 'u5' }),
    ];

    const firstPage = splitLeaderboardItems(items, 1);
    expect(firstPage.podium.map((item) => item.rank)).toEqual([1, 2, 3]);
    expect(firstPage.rows.map((item) => item.userId)).toEqual(['u4', 'u5']);

    const secondPage = splitLeaderboardItems(items, 2);
    expect(secondPage.podium).toEqual([]);
    expect(secondPage.rows).toHaveLength(5);
    expect(secondPage.rows).not.toBe(items);
  });

  it('detects whether current user is present on the page', () => {
    const items = [makeRatingRow({ userId: 'me' })];

    expect(isCurrentUserOnPage(items, 'me')).toBe(true);
    expect(isCurrentUserOnPage(items, 'other')).toBe(false);
    expect(isCurrentUserOnPage(items, '')).toBe(false);
    expect(isCurrentUserOnPage(items, null)).toBe(false);
    expect(isCurrentUserOnPage(items, undefined)).toBe(false);
  });

  it('calculates the page containing a given absolute rank', () => {
    expect(getPageForRank(1, 100)).toBe(1);
    expect(getPageForRank(100, 100)).toBe(1);
    expect(getPageForRank(101, 100)).toBe(2);
    expect(getPageForRank(145, 100)).toBe(2);
    expect(getPageForRank(201, 100)).toBe(3);
    expect(getPageForRank(0, 100)).toBe(1);
    expect(getPageForRank(Number.NaN, 100)).toBe(1);
    expect(getPageForRank(15, 0)).toBe(15);
    expect(getPageForRank(15, Number.NaN)).toBe(15);
  });
});
