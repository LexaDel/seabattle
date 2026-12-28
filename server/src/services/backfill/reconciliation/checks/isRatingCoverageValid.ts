import type { ReconciliationMatchRecord } from '../recordModel.js';

import { isRatingEligible } from '../../../rating/rating.js';

export function isRatingCoverageValid(match: ReconciliationMatchRecord): boolean {
  const expectedEligible = isExpectedRatingEligible(match);

  if (expectedEligible && match.participants.length !== 2) {
    return false;
  }

  for (const participant of match.participants) {
    if (participant.ratingEligible !== expectedEligible || participant.hasRating !== expectedEligible) {
      return false;
    }

    if (expectedEligible) {
      if (participant.ratingBefore === null || participant.ratingAfter === null || participant.ratingDelta === null) {
        return false;
      }
    } else if (
      participant.ratingBefore !== null ||
      participant.ratingAfter !== null ||
      participant.ratingDelta !== null
    ) {
      return false;
    }
  }

  if (match.ratingChanges.length !== (expectedEligible ? 2 : 0)) {
    return false;
  }

  if (!expectedEligible) {
    return true;
  }

  if (new Set(match.ratingChanges.map((change) => change.userId)).size !== match.participants.length) {
    return false;
  }

  for (const change of match.ratingChanges) {
    const participant = match.participants.find((candidate) => candidate.userId === change.userId);

    if (
      !participant ||
      participant.ratingBefore !== change.before ||
      participant.ratingDelta !== change.delta ||
      participant.ratingAfter !== change.after
    ) {
      return false;
    }
  }

  return true;
}

function isExpectedRatingEligible(match: ReconciliationMatchRecord): boolean {
  if (match.source !== 'LIVE' || match.game === null) {
    return false;
  }

  return isRatingEligible({
    mode: match.mode,
    status: match.status,
    player1Id: match.game.player1Id,
    player2Id: match.game.player2Id,
    winnerId: match.game.winnerId,
  });
}
