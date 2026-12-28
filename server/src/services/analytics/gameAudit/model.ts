export type LegacyGameStatus = 'PENDING' | 'IN_PROGRESS' | 'FINISHED' | 'FORFEITED';

export type LegacyGameCategory = 'eligible' | 'skip-unfinished' | 'skip-incomplete' | 'conflict';

export interface LegacyGameRecord {
  id: string;
  status: LegacyGameStatus;
  player1Id: string;
  player2Id: string | null;
  winnerId: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export interface LegacyGameClassification {
  category: LegacyGameCategory;
  reasons: string[];
  durationSec: number | null;
}

export interface GameAuditExample {
  category: LegacyGameCategory;
  status: LegacyGameStatus;
  reasons: string[];
  durationSec: number | null;
}

export interface GameAuditReport {
  generatedAt: string;
  readOnly: true;
  totals: {
    games: number;
    byStatus: Record<LegacyGameStatus, number>;
  };
  dataQuality: {
    missingPlayer2Id: number;
    missingWinnerId: number;
    missingStartedAt: number;
    missingFinishedAt: number;
  };
  dateRange: {
    earliestFinishedAt: string | null;
    latestFinishedAt: string | null;
  };
  timeDistribution: {
    byMonth: Record<string, number>;
  };
  classification: {
    eligible: number;
    skipUnfinished: number;
    skipIncomplete: number;
    conflict: number;
  };
  durations: {
    eligibleWithDuration: number;
    eligibleWithoutStart: number;
  };
  reasons: Record<string, number>;
  reasonsByCategory: Record<LegacyGameCategory, Record<string, number>>;
  examples: GameAuditExample[];
}

export interface GameAuditAccumulatorOptions {
  maxExamplesPerCategory?: number;
}

export interface GameAuditAccumulator {
  add: (game: LegacyGameRecord) => void;
  toReport: (options?: { generatedAt?: Date }) => GameAuditReport;
}
