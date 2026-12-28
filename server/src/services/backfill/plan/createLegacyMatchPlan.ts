import type { LegacyGameRecord } from '../../analytics/gameAudit/index.js';
import type { BackfillMatchStatus, LegacyGameBackfillPlan, LegacyMatchParticipantPlan } from './model.js';

import { classifyLegacyGame } from '../../analytics/gameAudit/index.js';
import { BACKFILL_DATA_VERSION } from './constants.js';

export function createLegacyMatchPlan(game: LegacyGameRecord, now = new Date()): LegacyGameBackfillPlan {
  const classification = classifyLegacyGame(game, now);

  if (classification.category !== 'eligible') {
    return {
      gameId: game.id,
      category: classification.category,
      reasons: [...classification.reasons],
    };
  }

  // classifyLegacyGame guarantees these fields for eligible games.
  const status = game.status as BackfillMatchStatus;
  const player2Id = game.player2Id as string;
  const winnerId = game.winnerId as string;
  const finishedAt = game.finishedAt as Date;
  const player1Won = winnerId === game.player1Id;

  return {
    gameId: game.id,
    category: 'eligible',
    match: {
      gameId: game.id,
      mode: 'ONLINE',
      status,
      startedAt: game.startedAt,
      finishedAt,
      durationSec: classification.durationSec,
      dataVersion: BACKFILL_DATA_VERSION,
      source: 'BACKFILL',
      participants: [
        createParticipant(game.player1Id, 'PLAYER1', player1Won, finishedAt),
        createParticipant(player2Id, 'PLAYER2', !player1Won, finishedAt),
      ],
    },
  };
}

function createParticipant(
  userId: string,
  side: 'PLAYER1' | 'PLAYER2',
  won: boolean,
  finishedAt: Date,
): LegacyMatchParticipantPlan {
  return {
    userId,
    side,
    result: won ? 'WIN' : 'LOSS',
    shots: null,
    hits: null,
    misses: null,
    ratingEligible: false,
    ratingBefore: null,
    ratingAfter: null,
    ratingDelta: null,
    finishedAt,
    hasShots: false,
    hasShipStats: false,
    hasBoards: false,
    hasRating: false,
  };
}
