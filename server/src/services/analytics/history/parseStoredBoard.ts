import { ERROR_CODES } from '@seabattle/game-protocol';

import type { MatchBoardSnapshotV1 } from '../../game/liveMatch.js';

import { logger } from '../../../logger.js';
import { ApiError } from '../../../utils/ApiError.js';
import { matchBoardSnapshotSchema } from '../../game/liveMatch.js';

export function parseStoredBoard(board: unknown): MatchBoardSnapshotV1 {
  const parsed = matchBoardSnapshotSchema.safeParse(board);

  if (!parsed.success) {
    logger.error('Stored match board snapshot failed schema validation', {
      issuePaths: parsed.error.issues.map((issue) => issue.path.join('.')),
    });
    throw new ApiError('Board snapshot is unavailable', 500, ERROR_CODES.INTERNAL_ERROR);
  }

  return parsed.data;
}
