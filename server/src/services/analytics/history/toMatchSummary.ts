import { ERROR_CODES } from '@seabattle/game-protocol';

import type { HistoryParticipantRecord } from './historySelect.js';
import type { MatchSummary } from './model.js';

import { ApiError } from '../../../utils/ApiError.js';
import { mapParticipantBlock } from './mapParticipantBlock.js';

export function toMatchSummary(currentUserId: string, row: HistoryParticipantRecord): MatchSummary {
  const opponent = row.match.participants.find((candidate) => candidate.userId !== currentUserId);

  if (!opponent) {
    throw new ApiError('Match opponent data is missing', 500, ERROR_CODES.INTERNAL_ERROR);
  }

  const you = mapParticipantBlock(row);

  return {
    id: row.match.id,
    status: row.match.status,
    result: you.result,
    opponent: {
      userId: opponent.userId,
      displayName: opponent.user.displayName,
    },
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
