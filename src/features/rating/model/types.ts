export type RatingPeriod = 'all';

export interface RatingRow {
  rank: number;
  userId: string;
  displayName: string;
  rating: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
}

export interface RatingMe {
  ranked: boolean;
  rank: number | null;
  rating: number | null;
  wins: number;
  losses: number;
  matchesPlayed: number;
}

export interface RatingPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface RatingListResult {
  items: RatingRow[];
  pagination: RatingPaginationMeta;
  me: RatingMe;
}

export interface RatingListParams {
  page: number;
  limit: number;
  period?: RatingPeriod;
}

export type RatingPaginationItem = { type: 'page'; page: number } | { type: 'ellipsis'; key: string };

export type RatingRankTone = '1' | '2' | '3' | 'default';
