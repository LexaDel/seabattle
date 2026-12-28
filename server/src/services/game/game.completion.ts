import type { GameWithPlayers } from './game.model.js';
import type { LiveMatchData } from './liveMatch.js';

import { logger } from '../../logger.js';
import { prisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { isRecordNotFoundError } from '../../utils/isRecordNotFoundError.js';
import { gameInclude } from './game.model.js';
import { liveMatchDataSchema } from './liveMatch.js';
import { incrementUserStats, persistCompletedMatch } from './matchPersistence.js';

export async function surrenderGame(
  gameId: string,
  loserId: string,
  liveData?: LiveMatchData | null,
): Promise<GameWithPlayers> {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.findUnique({
      where: { id: gameId },
      include: gameInclude,
    });

    if (!game) {
      throw new ApiError('Game not found', 404);
    }

    if (game.status === 'FINISHED' || game.status === 'FORFEITED') {
      if (game.player2Id === null) {
        throw new ApiError('Game needs two players', 400);
      }

      if (loserId !== game.player1Id && loserId !== game.player2Id) {
        throw new ApiError('Player is not a participant of this game', 400);
      }

      const existingWinnerId = game.player1Id === loserId ? game.player2Id : game.player1Id;

      if (game.winnerId === existingWinnerId) {
        return game;
      }

      throw new ApiError('Game is already finished', 409);
    }

    if (game.status !== 'IN_PROGRESS') {
      throw new ApiError('Game is not in progress', 409);
    }

    if (game.player2Id === null) {
      throw new ApiError('Game needs two players', 400);
    }

    if (loserId !== game.player1Id && loserId !== game.player2Id) {
      throw new ApiError('Player is not a participant of this game', 400);
    }

    const winnerId = game.player1Id === loserId ? game.player2Id : game.player1Id;
    const validatedLiveData = requireLiveMatchData(liveData, gameId, 'surrenderGame');
    const finishedAt = new Date();

    let updatedGame: GameWithPlayers;

    try {
      updatedGame = await tx.game.update({
        where: { id: gameId, status: 'IN_PROGRESS' },
        data: {
          status: 'FORFEITED',
          finishedAt,
          winnerId,
        },
        include: gameInclude,
      });
    } catch (error) {
      if (!isRecordNotFoundError(error)) {
        throw error;
      }

      const currentGame = await tx.game.findUnique({
        where: { id: gameId },
        include: gameInclude,
      });

      if (
        currentGame &&
        (currentGame.status === 'FINISHED' || currentGame.status === 'FORFEITED') &&
        currentGame.player2Id !== null &&
        (loserId === currentGame.player1Id || loserId === currentGame.player2Id)
      ) {
        const currentWinnerId = currentGame.player1Id === loserId ? currentGame.player2Id : currentGame.player1Id;

        if (currentGame.winnerId === currentWinnerId) {
          return currentGame;
        }
      }

      throw new ApiError('Game is already finished', 409);
    }

    await persistCompletedMatch(tx, {
      game,
      winnerId,
      status: 'FORFEITED',
      finishedAt,
      liveData: validatedLiveData,
    });
    await incrementUserStats(tx, winnerId, loserId);

    return updatedGame;
  });
}

export async function finishGame(
  gameId: string,
  winnerId: string,
  liveData?: LiveMatchData | null,
): Promise<GameWithPlayers> {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.findUnique({
      where: { id: gameId },
      include: gameInclude,
    });

    if (!game) {
      throw new ApiError('Game not found', 404);
    }

    if (game.status === 'FINISHED' || game.status === 'FORFEITED') {
      if (game.winnerId === winnerId) {
        return game;
      }

      throw new ApiError('Game is already finished', 409);
    }

    if (game.status !== 'IN_PROGRESS') {
      throw new ApiError('Game is not in progress', 409);
    }

    if (game.player2Id === null) {
      throw new ApiError('Game is not ready to finish', 400);
    }

    if (winnerId !== game.player1Id && winnerId !== game.player2Id) {
      throw new ApiError('Winner is not a participant of this game', 400);
    }

    const loserId = game.player1Id === winnerId ? game.player2Id : game.player1Id;
    const validatedLiveData = requireLiveMatchData(liveData, gameId, 'finishGame');
    const finishedAt = new Date();

    let updatedGame: GameWithPlayers;

    try {
      updatedGame = await tx.game.update({
        where: { id: gameId, status: 'IN_PROGRESS' },
        data: {
          status: 'FINISHED',
          finishedAt,
          winnerId,
        },
        include: gameInclude,
      });
    } catch (error) {
      if (!isRecordNotFoundError(error)) {
        throw error;
      }

      const currentGame = await tx.game.findUnique({
        where: { id: gameId },
        include: gameInclude,
      });

      if (
        currentGame &&
        (currentGame.status === 'FINISHED' || currentGame.status === 'FORFEITED') &&
        currentGame.winnerId === winnerId
      ) {
        return currentGame;
      }

      throw new ApiError('Game is already finished', 409);
    }

    await persistCompletedMatch(tx, {
      game,
      winnerId,
      status: 'FINISHED',
      finishedAt,
      liveData: validatedLiveData,
    });
    await incrementUserStats(tx, winnerId, loserId);

    return updatedGame;
  });
}

function requireLiveMatchData(
  liveData: LiveMatchData | null | undefined,
  gameId: string,
  operation: 'finishGame' | 'surrenderGame',
): LiveMatchData {
  const parsed = liveMatchDataSchema.safeParse(liveData);

  if (!parsed.success) {
    logger.error('Live match data is missing or invalid', {
      gameId,
      operation,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    throw new ApiError('Live match data is missing or invalid', 500);
  }

  return parsed.data;
}
