import crypto from 'node:crypto';

import type { Prisma } from '../generated/prisma/client.js';

import { prisma } from '../prisma.js';
import { EMAIL_VERIFICATION_REQUIRED_MESSAGE } from '../services/user.service.js';
import { ApiError } from '../utils/ApiError.js';
import { isUniqueConstraintError } from '../utils/isUniqueConstraintError.js';

const gameInclude = {
  player1: {
    select: { id: true, email: true, displayName: true },
  },
  player2: {
    select: { id: true, email: true, displayName: true },
  },
  winner: {
    select: { id: true, email: true, displayName: true },
  },
} as const satisfies Prisma.GameInclude;

export type GameWithPlayers = Prisma.GameGetPayload<{ include: typeof gameInclude }>;

export interface CreateGameOptions {
  player1Id: string;
  player2Id?: string;
}

export async function createGame(options: CreateGameOptions): Promise<Prisma.GameGetPayload<{}>> {
  const { player1Id, player2Id } = options;

  const player1 = await prisma.user.findUnique({
    where: { id: player1Id },
  });

  if (!player1) {
    throw new ApiError('Player 1 not found', 404);
  }

  if (!player1.emailVerifiedAt) {
    throw new ApiError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, 403);
  }

  if (player2Id) {
    const player2 = await prisma.user.findUnique({
      where: { id: player2Id },
    });

    if (!player2) {
      throw new ApiError('Player 2 not found', 404);
    }

    if (!player2.emailVerifiedAt) {
      throw new ApiError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, 403);
    }
  }

  const maxAttempts = 10;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await prisma.game.create({
        data: {
          roomCode: generateRoomCode(),
          player1Id,
          player2Id: player2Id ?? null,
          status: 'PENDING',
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        continue;
      }
      throw error;
    }
  }

  throw new ApiError('Unable to generate a unique room code', 500);
}

export async function getGame(gameId: string): Promise<GameWithPlayers> {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: gameInclude,
  });

  if (!game) {
    throw new ApiError('Game not found', 404);
  }

  return game;
}

export async function finishGame(gameId: string, winnerId: string): Promise<GameWithPlayers> {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.findUnique({
      where: { id: gameId },
      include: gameInclude,
    });

    if (!game) {
      throw new ApiError('Game not found', 404);
    }

    if (game.status === 'FINISHED') {
      throw new ApiError('Game is already finished', 409);
    }

    if (game.player2Id === null) {
      throw new ApiError('Game is not ready to finish', 400);
    }

    if (winnerId !== game.player1Id && winnerId !== game.player2Id) {
      throw new ApiError('Winner is not a participant of this game', 400);
    }

    const loserId = game.player1Id === winnerId ? game.player2Id : game.player1Id;

    const updatedGame = await tx.game.update({
      where: { id: gameId },
      data: {
        status: 'FINISHED',
        finishedAt: new Date(),
        winnerId,
      },
      include: gameInclude,
    });

    await tx.user.update({
      where: { id: winnerId },
      data: { wins: { increment: 1 } },
    });

    await tx.user.update({
      where: { id: loserId },
      data: { losses: { increment: 1 } },
    });

    return updatedGame;
  });
}

function generateRoomCode(): string {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}
