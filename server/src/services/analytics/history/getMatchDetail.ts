import { ERROR_CODES } from '@seabattle/game-protocol';

import type { PrismaClient } from '../../../generated/prisma/client.js';
import type { MatchDetail } from './model.js';

import { prisma as defaultPrisma } from '../../../prisma.js';
import { ApiError } from '../../../utils/ApiError.js';
import { detailMatchSelect } from './detailSelect.js';
import { mapParticipantBlock } from './mapParticipantBlock.js';
import { projectOpponentBoard } from './projectOpponentBoard.js';
import { projectOwnBoard } from './projectOwnBoard.js';

export async function getMatchDetail(
  userId: string,
  matchId: string,
  client: PrismaClient = defaultPrisma,
): Promise<MatchDetail> {
  const match = await client.match.findFirst({
    where: {
      id: matchId,
      participants: {
        some: { userId },
      },
    },
    select: detailMatchSelect,
  });

  if (!match) {
    throw new ApiError('Match not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const you = match.participants.find((participant) => participant.userId === userId);

  if (!you) {
    throw new ApiError('Match not found', 404, ERROR_CODES.NOT_FOUND);
  }

  const opponent = match.participants.find((participant) => participant.userId !== userId);

  if (!opponent) {
    throw new ApiError('Match opponent data is missing', 500, ERROR_CODES.INTERNAL_ERROR);
  }

  const youBlock = mapParticipantBlock(you, you.shipStats);
  const opponentBlock = mapParticipantBlock(opponent, opponent.shipStats);
  const ownBoard = you.hasBoards && you.snapshot ? projectOwnBoard(you.snapshot.board) : null;
  const opponentBoard = opponent.hasBoards && opponent.snapshot ? projectOpponentBoard(opponent.snapshot.board) : null;

  return {
    id: match.id,
    status: match.status,
    result: youBlock.result,
    opponent: opponentBlock,
    you: youBlock,
    finishedAt: match.finishedAt.toISOString(),
    startedAt: match.startedAt ? match.startedAt.toISOString() : null,
    durationSec: match.durationSec,
    shots: youBlock.shots,
    hits: youBlock.hits,
    misses: youBlock.misses,
    accuracy: youBlock.accuracy,
    rating: youBlock.rating,
    dataAvailability: youBlock.dataAvailability,
    boards: {
      own: ownBoard,
      opponent: opponentBoard,
    },
  };
}
