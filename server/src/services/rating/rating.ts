export const INITIAL_RATING = 1000;
export const ELO_K = 32;

export interface RatingDeltas {
  winnerDelta: number;
  loserDelta: number;
}

export interface RatingEligibilityInput {
  mode: string;
  status: string;
  player1Id: string;
  player2Id: string | null;
  winnerId: string | null;
}

export function calculateExpectedScore(rating: number, opponentRating: number): number {
  return 1 / (1 + 10 ** ((opponentRating - rating) / 400));
}

export function calculateRatingDeltas(winnerRating: number, loserRating: number): RatingDeltas {
  const expectedWinnerScore = calculateExpectedScore(winnerRating, loserRating);
  const winnerDelta = Math.max(1, Math.round(ELO_K * (1 - expectedWinnerScore)));

  return {
    winnerDelta,
    loserDelta: -winnerDelta,
  };
}

export function isRatingEligible(match: RatingEligibilityInput): boolean {
  if (match.mode !== 'ONLINE') {
    return false;
  }

  if (match.status !== 'FINISHED' && match.status !== 'FORFEITED') {
    return false;
  }

  if (!match.player2Id || match.player1Id === match.player2Id) {
    return false;
  }

  return match.winnerId !== null && (match.winnerId === match.player1Id || match.winnerId === match.player2Id);
}
