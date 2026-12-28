export interface BackfillReconciliationSnapshot {
  generatedAt: Date;
  games: {
    total: number;
    eligible: number;
    eligibleWithoutMatch: number;
  };
  matches: {
    total: number;
    live: number;
    backfill: number;
    duplicateGameIds: number;
    backfillParticipantCountIssues: number;
    backfillLegacyFieldIssues: number;
    backfillExtraDataIssues: number;
    backfillGameMismatchIssues: number;
    liveDataIssues: number;
    ratingSumIssues: number;
    ratingCoverageIssues: number;
  };
  users: {
    total: number;
    totalWins: number;
    totalLosses: number;
    historyWins: number;
    historyLosses: number;
    usersWithWinsMismatch: number;
    usersWithLossesMismatch: number;
    usersWithAnyMismatch: number;
  };
}

export interface BackfillReconciliationInvariants {
  duplicateGameIdsAbsent: boolean;
  eligibleGamesBackfilled: boolean;
  backfillParticipantsValid: boolean;
  backfillLegacyFieldsValid: boolean;
  backfillExtraDataAbsent: boolean;
  backfillMatchesMatchGames: boolean;
  liveMatchDataValid: boolean;
  ratingDeltasZeroSum: boolean;
  ratingCoverageComplete: boolean;
  usersCountersMatchHistory: boolean;
}

export interface BackfillReconciliationReport {
  generatedAt: string;
  readOnly: true;
  ok: boolean;
  games: {
    total: number;
    eligible: number;
    eligibleWithoutMatch: number;
  };
  matches: {
    total: number;
    live: number;
    backfill: number;
    issues: {
      duplicateGameIds: number;
      backfillParticipantCount: number;
      backfillLegacyFields: number;
      backfillExtraData: number;
      backfillGameMismatch: number;
      liveData: number;
      ratingSum: number;
      ratingCoverage: number;
    };
  };
  usersCounters: {
    totalUsers: number;
    usersTotalWins: number;
    usersTotalLosses: number;
    historyTotalWins: number;
    historyTotalLosses: number;
    winsDelta: number;
    lossesDelta: number;
    usersWithWinsMismatch: number;
    usersWithLossesMismatch: number;
    usersWithAnyMismatch: number;
  };
  invariants: BackfillReconciliationInvariants;
}
