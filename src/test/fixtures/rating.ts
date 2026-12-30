import type { RatingListResult, RatingMe, RatingRow } from '../../features/rating/model';

export const RATING_ME_RANKED_FIXTURE: RatingMe = {
  ranked: true,
  rank: 8,
  rating: 2290,
  wins: 74,
  losses: 54,
  matchesPlayed: 128,
};

export const RATING_ME_UNRANKED_FIXTURE: RatingMe = {
  ranked: false,
  rank: null,
  rating: null,
  wins: 2,
  losses: 2,
  matchesPlayed: 4,
};

export const DEFAULT_RATING_ITEMS: RatingRow[] = [
  { rank: 1, userId: 'user-101', displayName: 'Адмирал_Х', rating: 3120, wins: 104, losses: 48, matchesPlayed: 152 },
  { rank: 2, userId: 'user-102', displayName: 'Морской_Волк', rating: 2840, wins: 87, losses: 53, matchesPlayed: 140 },
  { rank: 3, userId: 'user-103', displayName: 'Капитан_Немо', rating: 2715, wins: 79, losses: 57, matchesPlayed: 136 },
  { rank: 4, userId: 'user-104', displayName: 'Боцман', rating: 2580, wins: 70, losses: 58, matchesPlayed: 128 },
  { rank: 5, userId: 'user-105', displayName: 'Штурман', rating: 2490, wins: 65, losses: 55, matchesPlayed: 120 },
  { rank: 6, userId: 'user-106', displayName: 'Мичман', rating: 2410, wins: 61, losses: 57, matchesPlayed: 118 },
  { rank: 7, userId: 'user-107', displayName: 'Юнга', rating: 2350, wins: 59, losses: 56, matchesPlayed: 115 },
  { rank: 8, userId: 'user-1', displayName: 'Alice', rating: 2290, wins: 74, losses: 54, matchesPlayed: 128 },
  { rank: 9, userId: 'user-109', displayName: 'Лоцман', rating: 2210, wins: 54, losses: 56, matchesPlayed: 110 },
  { rank: 10, userId: 'user-110', displayName: 'Кок', rating: 2150, wins: 51, losses: 57, matchesPlayed: 108 },
];

export function makeRatingRow(overrides: Partial<RatingRow> = {}): RatingRow {
  return {
    rank: 1,
    userId: 'user-101',
    displayName: 'Адмирал_Х',
    rating: 3120,
    wins: 104,
    losses: 48,
    matchesPlayed: 152,
    ...overrides,
  };
}

export function makeRatingMe(overrides: Partial<RatingMe> = {}): RatingMe {
  return {
    ...RATING_ME_RANKED_FIXTURE,
    ...overrides,
  };
}

export function makeRatingListResult(overrides: Partial<RatingListResult> = {}): RatingListResult {
  const items = overrides.items ?? DEFAULT_RATING_ITEMS.map((item) => ({ ...item }));

  return {
    items,
    pagination: {
      page: 1,
      limit: 100,
      total: items.length,
      totalPages: items.length > 0 ? 1 : 0,
      ...overrides.pagination,
    },
    me: overrides.me ?? { ...RATING_ME_RANKED_FIXTURE },
  };
}
