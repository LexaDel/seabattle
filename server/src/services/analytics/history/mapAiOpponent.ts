import { COMPUTER_NAME } from '@seabattle/game-core';
import { ERROR_CODES } from '@seabattle/game-protocol';

import type { LiveMatchSideData } from '../../game/liveMatch.js';
import type { BoardView, MatchParticipantBlock } from './model.js';

import { ApiError } from '../../../utils/ApiError.js';
import { liveMatchSideSchema } from '../../game/liveMatch.js';
import { mapAccuracy } from './mapAccuracy.js';
import { mapDataAvailability } from './mapDataAvailability.js';
import { mapShipStats } from './mapShipStats.js';
import { projectOpponentBoard } from './projectOpponentBoard.js';

export function mapAiOpponent(
  aiSideRaw: unknown,
  humanResult: 'WIN' | 'LOSS',
): { opponentBlock: MatchParticipantBlock; opponentBoard: BoardView } {
  const side: LiveMatchSideData = parseAiSide(aiSideRaw);

  return {
    opponentBlock: {
      userId: null,
      displayName: COMPUTER_NAME,
      result: humanResult === 'WIN' ? 'loss' : 'win',
      shots: side.shots,
      hits: side.hits,
      misses: side.misses,
      accuracy: mapAccuracy(true, side.shots, side.hits),
      rating: null,
      shipStats: mapShipStats(true, side.shipStats),
      dataAvailability: mapDataAvailability({ hasShots: true, hasShipStats: true, hasBoards: true, hasRating: false }),
    },
    opponentBoard: projectOpponentBoard(side.board),
  };
}

function parseAiSide(aiSideRaw: unknown): LiveMatchSideData {
  const parsed = liveMatchSideSchema.safeParse(aiSideRaw);

  if (!parsed.success) {
    throw new ApiError('Match opponent data is missing', 500, ERROR_CODES.INTERNAL_ERROR);
  }

  return parsed.data;
}
