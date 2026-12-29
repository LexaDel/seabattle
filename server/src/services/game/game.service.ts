import { ERROR_CODES } from '@seabattle/game-protocol';
import crypto from 'node:crypto';

import type { GameWithPlayers } from './game.model.js';

import { prisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { isUniqueConstraintError } from '../../utils/isUniqueConstraintError.js';
import { EMAIL_VERIFICATION_REQUIRED_MESSAGE } from '../user/user.service.js';
import { gameInclude } from './game.model.js';

export { finishGame, surrenderGame } from './game.completion.js';
export type { GameWithPlayers } from './game.model.js';

export interface CreateGameOptions {
  player1Id: string;
  player2Id?: string;
  expiresAt?: Date;
}

export async function createGame(options: CreateGameOptions): Promise<GameWithPlayers> {
  const { player1Id, player2Id } = options;

  const player1 = await prisma.user.findUnique({
    where: { id: player1Id },
  });

  if (!player1) {
    throw new ApiError('Player 1 not found', 404);
  }

  if (!player1.emailVerifiedAt) {
    throw new ApiError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, 403, ERROR_CODES.EMAIL_NOT_VERIFIED);
  }

  if (player2Id) {
    const player2 = await prisma.user.findUnique({
      where: { id: player2Id },
    });

    if (!player2) {
      throw new ApiError('Player 2 not found', 404);
    }

    if (!player2.emailVerifiedAt) {
      throw new ApiError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, 403, ERROR_CODES.EMAIL_NOT_VERIFIED);
    }
  }

  await assertNoActiveGame(player1Id);

  if (player2Id) {
    await assertNoActiveGame(player2Id);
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
          expiresAt: options.expiresAt ?? null,
        },
        include: gameInclude,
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

export async function getGameByRoomCode(roomCode: string): Promise<GameWithPlayers> {
  const game = await prisma.game.findUnique({
    where: { roomCode },
    include: gameInclude,
  });

  if (!game) {
    throw new ApiError('Room not found', 404);
  }

  return game;
}

export async function joinGame(roomCode: string, player2Id: string): Promise<GameWithPlayers> {
  const player2 = await prisma.user.findUnique({
    where: { id: player2Id },
  });

  if (!player2) {
    throw new ApiError('Player not found', 404);
  }

  if (!player2.emailVerifiedAt) {
    throw new ApiError(EMAIL_VERIFICATION_REQUIRED_MESSAGE, 403, ERROR_CODES.EMAIL_NOT_VERIFIED);
  }

  const game = await getGameByRoomCode(roomCode);

  if (game.status !== 'PENDING') {
    throw new ApiError('Room is not accepting players', 409);
  }

  if (game.expiresAt && game.expiresAt.getTime() <= Date.now()) {
    await prisma.game.deleteMany({ where: { id: game.id } });
    throw new ApiError('Room has expired', 410);
  }

  if (game.player1Id === player2Id || game.player2Id === player2Id) {
    return game;
  }

  if (game.player2Id !== null) {
    throw new ApiError('Room is full', 409);
  }

  await assertNoActiveGame(player2Id, game.id);

  // Atomic compare-and-set on the free second slot: concurrent joins into the same room
  // (room:join and/or invite:accept from different players) cannot both write player2Id.
  const claimed = await prisma.game.updateMany({
    where: {
      id: game.id,
      status: 'PENDING',
      player2Id: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    data: { player2Id },
  });

  if (claimed.count > 0) {
    return getGameByRoomCode(game.roomCode);
  }

  // Lost the race: re-read committed room state to distinguish concurrent join, close and expiry.
  const current = await prisma.game.findUnique({
    where: { roomCode: game.roomCode },
    include: gameInclude,
  });

  if (!current) {
    throw new ApiError('Room not found', 404);
  }

  if (current.player1Id === player2Id || current.player2Id === player2Id) {
    return current;
  }

  if (current.status !== 'PENDING') {
    throw new ApiError('Room is not accepting players', 409);
  }

  if (current.expiresAt && current.expiresAt.getTime() <= Date.now()) {
    await prisma.game.deleteMany({ where: { id: current.id } });
    throw new ApiError('Room has expired', 410);
  }

  if (current.player2Id !== null) {
    throw new ApiError('Room is full', 409);
  }

  throw new ApiError('Room is not accepting players', 409);
}

export async function startGame(gameId: string): Promise<GameWithPlayers> {
  const game = await getGame(gameId);

  if (game.status !== 'PENDING') {
    throw new ApiError('Game has already started', 409);
  }

  if (game.player2Id === null) {
    throw new ApiError('Game needs two players', 400);
  }

  return prisma.game.update({
    where: { id: gameId },
    data: {
      status: 'IN_PROGRESS',
      startedAt: new Date(),
      expiresAt: null,
    },
    include: gameInclude,
  });
}

export async function leavePendingGame(gameId: string, playerId: string): Promise<GameWithPlayers | null> {
  const game = await getGame(gameId);

  if (game.status !== 'PENDING') {
    throw new ApiError('Use surrender to leave an active game', 409);
  }

  if (game.player1Id === playerId) {
    await prisma.game.delete({ where: { id: gameId } });
    return null;
  }

  if (game.player2Id !== playerId) {
    throw new ApiError('Player is not a participant of this room', 403);
  }

  return prisma.game.update({
    where: { id: gameId },
    data: { player2Id: null },
    include: gameInclude,
  });
}

export async function closeGame(gameId: string): Promise<GameWithPlayers> {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: gameInclude,
  });

  if (!game) {
    throw new ApiError('Game not found', 404);
  }

  if (game.status !== 'IN_PROGRESS') {
    throw new ApiError('Game is not in progress', 409);
  }

  return prisma.game.update({
    where: { id: gameId },
    data: {
      status: 'FINISHED',
      finishedAt: new Date(),
      winnerId: null,
    },
    include: gameInclude,
  });
}

export async function cleanupExpiredRooms(now = new Date()): Promise<number> {
  const result = await prisma.game.deleteMany({
    where: {
      status: 'PENDING',
      expiresAt: { lte: now },
    },
  });

  return result.count;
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

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 8;

async function assertNoActiveGame(userId: string, excludeGameId?: string): Promise<void> {
  const activeGame = await prisma.game.findFirst({
    where: {
      status: { in: ['PENDING', 'IN_PROGRESS'] },
      OR: [{ player1Id: userId }, { player2Id: userId }],
      ...(excludeGameId ? { NOT: { id: excludeGameId } } : {}),
    },
    select: { id: true },
  });

  if (activeGame) {
    throw new ApiError('Player already has an active game', 409);
  }
}

function generateRoomCode(): string {
  return Array.from(
    { length: ROOM_CODE_LENGTH },
    () => ROOM_CODE_ALPHABET[crypto.randomInt(ROOM_CODE_ALPHABET.length)],
  ).join('');
}
