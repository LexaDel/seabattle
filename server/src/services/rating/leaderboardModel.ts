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

export interface RatingListResult {
  items: RatingRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  me: RatingMe;
}
