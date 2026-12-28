import type { BackfillReconciliationSnapshot } from './model.js';
import type {
  ReconciliationAccumulator,
  ReconciliationGameRecord,
  ReconciliationMatchRecord,
  ReconciliationUserRecord,
} from './recordModel.js';

import { classifyLegacyGame } from '../../analytics/gameAudit/index.js';
import {
  backfillMatchMatchesGame,
  hasLegacyExtraData,
  hasLegacyParticipantData,
  hasTwoValidParticipants,
  isRatingCoverageValid,
  isRatingDeltaConsistent,
  isValidLiveMatch,
} from './checks/index.js';
import { summarizeUserCounters } from './summarizeUserCounters.js';

export function createReconciliationAccumulator(now = new Date()): ReconciliationAccumulator {
  const totals = {
    games: 0,
    eligibleGames: 0,
    eligibleGamesWithoutMatch: 0,
    matches: 0,
    liveMatches: 0,
    backfillMatches: 0,
    duplicateGameIds: 0,
    backfillParticipantCountIssues: 0,
    backfillLegacyFieldIssues: 0,
    backfillExtraDataIssues: 0,
    backfillGameMismatchIssues: 0,
    liveDataIssues: 0,
    ratingSumIssues: 0,
    ratingCoverageIssues: 0,
    users: 0,
    userWins: 0,
    userLosses: 0,
    historyWins: 0,
    historyLosses: 0,
  };
  const seenMatchGameIds = new Set<string>();
  const userCounters = new Map<string, { wins: number; losses: number }>();
  const historyWinsByUser = new Map<string, number>();
  const historyLossesByUser = new Map<string, number>();

  const addGame = (game: ReconciliationGameRecord): void => {
    totals.games += 1;

    if (classifyLegacyGame(game, now).category !== 'eligible') {
      return;
    }

    totals.eligibleGames += 1;

    if (!game.hasMatch) {
      totals.eligibleGamesWithoutMatch += 1;
    }
  };

  const addMatch = (match: ReconciliationMatchRecord): void => {
    totals.matches += 1;

    if (seenMatchGameIds.has(match.gameId)) {
      totals.duplicateGameIds += 1;
    } else {
      seenMatchGameIds.add(match.gameId);
    }

    if (match.source === 'LIVE') {
      totals.liveMatches += 1;
    } else {
      totals.backfillMatches += 1;
    }

    addParticipantResults(match, totals, historyWinsByUser, historyLossesByUser);

    if (match.source === 'BACKFILL') {
      if (!hasTwoValidParticipants(match.participants)) {
        totals.backfillParticipantCountIssues += 1;
      }

      if (hasLegacyParticipantData(match.participants)) {
        totals.backfillLegacyFieldIssues += 1;
      }

      if (hasLegacyExtraData(match)) {
        totals.backfillExtraDataIssues += 1;
      }

      if (!backfillMatchMatchesGame(match, now)) {
        totals.backfillGameMismatchIssues += 1;
      }
    } else if (!isValidLiveMatch(match)) {
      totals.liveDataIssues += 1;
    }

    if (!isRatingDeltaConsistent(match)) {
      totals.ratingSumIssues += 1;
    }

    if (!isRatingCoverageValid(match)) {
      totals.ratingCoverageIssues += 1;
    }
  };

  const addUser = (user: ReconciliationUserRecord): void => {
    totals.users += 1;
    totals.userWins += user.wins;
    totals.userLosses += user.losses;
    userCounters.set(user.id, { wins: user.wins, losses: user.losses });
  };

  const toSnapshot = (generatedAt: Date): BackfillReconciliationSnapshot => ({
    generatedAt,
    games: {
      total: totals.games,
      eligible: totals.eligibleGames,
      eligibleWithoutMatch: totals.eligibleGamesWithoutMatch,
    },
    matches: {
      total: totals.matches,
      live: totals.liveMatches,
      backfill: totals.backfillMatches,
      duplicateGameIds: totals.duplicateGameIds,
      backfillParticipantCountIssues: totals.backfillParticipantCountIssues,
      backfillLegacyFieldIssues: totals.backfillLegacyFieldIssues,
      backfillExtraDataIssues: totals.backfillExtraDataIssues,
      backfillGameMismatchIssues: totals.backfillGameMismatchIssues,
      liveDataIssues: totals.liveDataIssues,
      ratingSumIssues: totals.ratingSumIssues,
      ratingCoverageIssues: totals.ratingCoverageIssues,
    },
    users: {
      total: totals.users,
      totalWins: totals.userWins,
      totalLosses: totals.userLosses,
      historyWins: totals.historyWins,
      historyLosses: totals.historyLosses,
      ...summarizeUserCounters(userCounters, historyWinsByUser, historyLossesByUser),
    },
  });

  return { addGame, addMatch, addUser, toSnapshot };
}

function addParticipantResults(
  match: ReconciliationMatchRecord,
  totals: { historyWins: number; historyLosses: number },
  historyWinsByUser: Map<string, number>,
  historyLossesByUser: Map<string, number>,
): void {
  for (const participant of match.participants) {
    if (participant.result === 'WIN') {
      totals.historyWins += 1;
      historyWinsByUser.set(participant.userId, (historyWinsByUser.get(participant.userId) ?? 0) + 1);
    } else {
      totals.historyLosses += 1;
      historyLossesByUser.set(participant.userId, (historyLossesByUser.get(participant.userId) ?? 0) + 1);
    }
  }
}
