import type { BackfillReconciliationReport, BackfillReconciliationSnapshot } from './model.js';

export function buildBackfillReconciliationReport(
  snapshot: BackfillReconciliationSnapshot,
): BackfillReconciliationReport {
  const { games, matches, users } = snapshot;
  const winsDelta = users.totalWins - users.historyWins;
  const lossesDelta = users.totalLosses - users.historyLosses;
  const invariants: BackfillReconciliationReport['invariants'] = {
    duplicateGameIdsAbsent: matches.duplicateGameIds === 0,
    eligibleGamesBackfilled: games.eligibleWithoutMatch === 0,
    backfillParticipantsValid: matches.backfillParticipantCountIssues === 0,
    backfillLegacyFieldsValid: matches.backfillLegacyFieldIssues === 0,
    backfillExtraDataAbsent: matches.backfillExtraDataIssues === 0,
    backfillMatchesMatchGames: matches.backfillGameMismatchIssues === 0,
    liveMatchDataValid: matches.liveDataIssues === 0,
    ratingDeltasZeroSum: matches.ratingSumIssues === 0,
    ratingCoverageComplete: matches.ratingCoverageIssues === 0,
    usersCountersMatchHistory:
      users.usersWithWinsMismatch === 0 &&
      users.usersWithLossesMismatch === 0 &&
      users.usersWithAnyMismatch === 0 &&
      winsDelta === 0 &&
      lossesDelta === 0,
  };

  return {
    generatedAt: snapshot.generatedAt.toISOString(),
    readOnly: true,
    ok: Object.values(invariants).every(Boolean),
    games: { ...games },
    matches: {
      total: matches.total,
      live: matches.live,
      backfill: matches.backfill,
      issues: {
        duplicateGameIds: matches.duplicateGameIds,
        backfillParticipantCount: matches.backfillParticipantCountIssues,
        backfillLegacyFields: matches.backfillLegacyFieldIssues,
        backfillExtraData: matches.backfillExtraDataIssues,
        backfillGameMismatch: matches.backfillGameMismatchIssues,
        liveData: matches.liveDataIssues,
        ratingSum: matches.ratingSumIssues,
        ratingCoverage: matches.ratingCoverageIssues,
      },
    },
    usersCounters: {
      totalUsers: users.total,
      usersTotalWins: users.totalWins,
      usersTotalLosses: users.totalLosses,
      historyTotalWins: users.historyWins,
      historyTotalLosses: users.historyLosses,
      winsDelta,
      lossesDelta,
      usersWithWinsMismatch: users.usersWithWinsMismatch,
      usersWithLossesMismatch: users.usersWithLossesMismatch,
      usersWithAnyMismatch: users.usersWithAnyMismatch,
    },
    invariants,
  };
}
