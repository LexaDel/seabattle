import { COMPUTER_NAME } from '@seabattle/game-core';
import { ERROR_CODES } from '@seabattle/game-protocol';

import type { HistoryParticipantRecord } from './historySelect.js';
import type { MatchSummary } from './model.js';

import { ApiError } from '../../../utils/ApiError.js';
import { mapAiDifficulty } from './mapAiDifficulty.js';
import { mapParticipantBlock } from './mapParticipantBlock.js';

export function toMatchSummary(currentUserId: string, row: HistoryParticipantRecord): MatchSummary {
  const you = mapParticipantBlock(row);
  const isAi = row.match.mode === 'AI';
  let opponent: MatchSummary['opponent'];
  let aiDifficulty: MatchSummary['aiDifficulty'] = null;

  if (isAi) {
    aiDifficulty = mapAiDifficulty(row.match.aiDifficulty);
    if (aiDifficulty === null) {
      throw new ApiError('Match opponent data is missing', 500, ERROR_CODES.INTERNAL_ERROR);
    }

    opponent = { userId: null, displayName: COMPUTER_NAME };
  } else {
    const humanOpponent = row.match.participants.find((candidate) => candidate.userId !== currentUserId);
    if (!humanOpponent) {
      throw new ApiError('Match opponent data is missing', 500, ERROR_CODES.INTERNAL_ERROR);
    }

    opponent = {
      userId: humanOpponent.userId,
      displayName: humanOpponent.user.displayName,
    };
  }

  return {
    id: row.match.id,
    mode: row.match.mode,
    aiDifficulty,
    status: row.match.status,
    result: you.result,
    opponent,
    finishedAt: row.match.finishedAt.toISOString(),
    startedAt: row.match.startedAt ? row.match.startedAt.toISOString() : null,
    durationSec: row.match.durationSec,
    shots: you.shots,
    hits: you.hits,
    misses: you.misses,
    accuracy: you.accuracy,
    rating: you.rating,
    dataAvailability: you.dataAvailability,
  };
}
