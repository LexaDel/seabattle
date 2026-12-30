export interface ProfileStats {
  wins: number;
  losses: number;
}

export type ExtendedStatsPeriod = 'all';

export interface ExtendedStatsParams {
  period?: ExtendedStatsPeriod;
}

export interface StreakView {
  result: 'win' | 'loss';
  length: number;
}

export interface ExtendedStats {
  matches: number;
  wins: number;
  losses: number;
  winRate: number | null;
  avgAccuracy: number | null;
  currentStreak: StreakView | null;
  bestStreak: StreakView | null;
  matchesByDay: Array<{ date: string; count: number }>;
  shipsSunk: {
    '1': number;
    '2': number;
    '3': number;
    '4': number;
  } | null;
  previousPeriod: null;
}
