import type { RatingRankTone, RatingRow } from './types';

import { RATING_TOP_COUNT } from './constants';

export function getRankTone(rank: number): RatingRankTone {
  if (rank === 1 || rank === 2 || rank === 3) {
    return String(rank) as RatingRankTone;
  }

  return 'default';
}

export function getPodiumMedal(rank: number): string {
  if (rank === 1) {
    return '🥇';
  }

  if (rank === 2) {
    return '🥈';
  }

  if (rank === 3) {
    return '🥉';
  }

  return '🏅';
}

export function splitLeaderboardItems(
  items: readonly RatingRow[],
  page: number,
): {
  podium: RatingRow[];
  rows: RatingRow[];
} {
  if (page !== 1) {
    return { podium: [], rows: [...items] };
  }

  const podium = items
    .filter((item) => item.rank >= 1 && item.rank <= RATING_TOP_COUNT)
    .toSorted((a, b) => a.rank - b.rank);
  const podiumUserIds = new Set(podium.map((item) => item.userId));

  return {
    podium,
    rows: items.filter((item) => !podiumUserIds.has(item.userId)),
  };
}

export function isCurrentUserOnPage(items: readonly RatingRow[], userId: string | null | undefined): boolean {
  if (userId === null || userId === undefined || userId === '') {
    return false;
  }

  return items.some((item) => item.userId === userId);
}

export function getPageForRank(rank: number, limit: number): number {
  if (!Number.isFinite(rank) || rank < 1) {
    return 1;
  }

  const safeLimit = Number.isFinite(limit) && limit >= 1 ? Math.floor(limit) : 1;

  return Math.max(1, Math.ceil(rank / safeLimit));
}
