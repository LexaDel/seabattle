import type { PlayerInfo } from '@seabattle/game-core';

import { createField, createShips, listOfShip, ORIENTATION, placeShip, SIZE_FIELD } from '@seabattle/game-core';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../prisma.js', () => {
  const mockPrisma = {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    game: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    match: {
      create: vi.fn(),
    },
    ratingState: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  };

  return { prisma: mockPrisma };
});

import type { LiveMatchData } from './liveMatch.js';

import { logger } from '../../logger.js';
import { prisma } from '../../prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  cleanupExpiredRooms,
  closeGame,
  createGame,
  finishGame,
  getGame,
  joinGame,
  leavePendingGame,
  startGame,
  surrenderGame,
} from './game.service.js';
import { buildMatchBoardSnapshot } from './liveMatch.js';

const LIVE_SHIP_PLACEMENTS = [
  { id: 9, x: 0, y: 0, orientation: 'horizontal' },
  { id: 7, x: 5, y: 0, orientation: 'horizontal' },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' },
  { id: 6, x: 0, y: 4, orientation: 'vertical' },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' },
  { id: 3, x: 3, y: 9, orientation: 'horizontal' },
] as const;

function createLiveSide(name: string, shots = 0, hits = 0, misses = 0): LiveMatchData['player1'] {
  const field = createField(SIZE_FIELD);
  const ships = createShips(listOfShip);

  for (const placement of LIVE_SHIP_PLACEMENTS) {
    placeShip(field, placement.id, ships.get(placement.id)!.getSize(), {
      x: placement.x,
      y: placement.y,
      orientation: placement.orientation === 'horizontal' ? ORIENTATION.HORIZONTAL : ORIENTATION.VERTICAL,
    });
  }

  const player: PlayerInfo = {
    name,
    field,
    ships,
    history: { steps: [] },
    isPC: false,
    kills: 0,
    misses: 0,
  };

  return {
    shots,
    hits,
    misses,
    shipStats: [
      { shipSize: 1, count: 0 },
      { shipSize: 2, count: 0 },
      { shipSize: 3, count: 0 },
      { shipSize: 4, count: 0 },
    ],
    board: buildMatchBoardSnapshot(player),
  };
}

function createLiveMatchData(): LiveMatchData {
  return {
    player1: createLiveSide('player-1', 5, 3, 2),
    player2: createLiveSide('player-2', 4, 1, 3),
  };
}

function mockRatingStates(player1Rating: number | null, player2Rating: number | null): void {
  vi.mocked(prisma.ratingState.findUnique)
    .mockResolvedValueOnce(player1Rating === null ? null : ({ userId: 'p1', rating: player1Rating } as never))
    .mockResolvedValueOnce(player2Rating === null ? null : ({ userId: 'p2', rating: player2Rating } as never));
}

describe('createGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.game.findFirst).mockResolvedValue(null);
  });

  it('throws 404 when player 1 does not exist', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(createGame({ player1Id: 'p1' })).rejects.toThrow(new ApiError('Player 1 not found', 404));
  });

  it('throws 404 when player 2 does not exist', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: 'p1', emailVerifiedAt: new Date() } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

    await expect(createGame({ player1Id: 'p1', player2Id: 'p2' })).rejects.toThrow(
      new ApiError('Player 2 not found', 404),
    );
  });

  it('throws 403 when player 1 has not verified the email', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p1', emailVerifiedAt: null } as never);

    await expect(createGame({ player1Id: 'p1' })).rejects.toThrow(
      new ApiError(
        'Email verification is required for online play and statistics',
        403,
        ERROR_CODES.EMAIL_NOT_VERIFIED,
      ),
    );
    expect(prisma.game.create).not.toHaveBeenCalled();
  });

  it('throws 403 when player 2 has not verified the email', async () => {
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce({ id: 'p1', emailVerifiedAt: new Date() } as never)
      .mockResolvedValueOnce({ id: 'p2', emailVerifiedAt: null } as never);

    await expect(createGame({ player1Id: 'p1', player2Id: 'p2' })).rejects.toThrow(
      new ApiError(
        'Email verification is required for online play and statistics',
        403,
        ERROR_CODES.EMAIL_NOT_VERIFIED,
      ),
    );
    expect(prisma.game.create).not.toHaveBeenCalled();
  });

  it('throws 409 when player 1 already has an active game', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);
    vi.mocked(prisma.game.findFirst).mockResolvedValue({ id: 'active-game' } as never);

    await expect(createGame({ player1Id: 'p1' })).rejects.toThrow(
      new ApiError('Player already has an active game', 409),
    );
    expect(prisma.game.create).not.toHaveBeenCalled();
    expect(prisma.game.findFirst).toHaveBeenCalledWith({
      where: {
        status: { in: ['PENDING', 'IN_PROGRESS'] },
        OR: [{ player1Id: 'p1' }, { player2Id: 'p1' }],
      },
      select: { id: true },
    });
  });

  it('throws 409 when player 2 already has an active game', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'player-id', emailVerifiedAt: new Date() } as never);
    vi.mocked(prisma.game.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'active-game' } as never);

    await expect(createGame({ player1Id: 'p1', player2Id: 'p2' })).rejects.toThrow(
      new ApiError('Player already has an active game', 409),
    );
    expect(prisma.game.create).not.toHaveBeenCalled();
  });

  it('creates a game with both players', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'player-id', emailVerifiedAt: new Date() } as never);
    vi.mocked(prisma.game.create).mockResolvedValue({
      id: 'game-1',
      roomCode: 'ABCDEF',
      player1Id: 'p1',
      player2Id: 'p2',
      status: 'PENDING',
    } as never);

    const game = await createGame({ player1Id: 'p1', player2Id: 'p2' });

    expect(game.player2Id).toBe('p2');
  });

  it('creates a game with an 8-character room code', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);
    vi.mocked(prisma.game.create).mockResolvedValue({
      id: 'game-1',
      roomCode: 'ABC23456',
      player1Id: 'p1',
      player2Id: null,
      status: 'PENDING',
    } as never);

    const game = await createGame({ player1Id: 'p1' });

    expect(game.roomCode).toHaveLength(8);
    expect(game.roomCode).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/);
    expect(prisma.game.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          player1Id: 'p1',
          player2Id: null,
          status: 'PENDING',
        }),
      }),
    );
  });

  it('retries when a generated room code collides', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);
    const conflictError = Object.assign(new Error('Unique constraint'), {
      code: 'P2002',
    });
    vi.mocked(prisma.game.create)
      .mockRejectedValueOnce(conflictError)
      .mockResolvedValueOnce({
        id: 'game-1',
        roomCode: 'UNIQUE',
        player1Id: 'p1',
        player2Id: null,
        status: 'PENDING',
      } as never);

    const game = await createGame({ player1Id: 'p1' });

    expect(prisma.game.create).toHaveBeenCalledTimes(2);
    expect(game.roomCode).toBe('UNIQUE');
  });

  it('throws non-unique database errors immediately', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);
    const dbError = new Error('connection lost');
    vi.mocked(prisma.game.create).mockRejectedValue(dbError);

    await expect(createGame({ player1Id: 'p1' })).rejects.toThrow(dbError);
  });

  it('throws 500 when it cannot generate a unique room code', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);
    const conflictError = Object.assign(new Error('Unique constraint'), {
      code: 'P2002',
    });
    vi.mocked(prisma.game.create).mockRejectedValue(conflictError);

    await expect(createGame({ player1Id: 'p1' })).rejects.toThrow(
      new ApiError('Unable to generate a unique room code', 500),
    );
  });
});

describe('getGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws 404 when the game does not exist', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(null);

    await expect(getGame('missing')).rejects.toThrow(new ApiError('Game not found', 404));
  });

  it('returns the game with players', async () => {
    const game = {
      id: 'game-1',
      roomCode: 'ABCDEF',
      status: 'PENDING',
      player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
      player2: null,
      winner: null,
    };
    vi.mocked(prisma.game.findUnique).mockResolvedValue(game as never);

    const result = await getGame('game-1');

    expect(result).toEqual(game);
  });
});

describe('finishGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.match.create).mockResolvedValue({ id: 'match-1' } as never);
    vi.mocked(prisma.ratingState.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.ratingState.upsert).mockResolvedValue({} as never);
  });

  it('throws 404 when the game does not exist', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(null);

    await expect(finishGame('missing', 'p1')).rejects.toThrow(new ApiError('Game not found', 404));
  });

  it('throws 409 when the game is already finished', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'FINISHED',
      player1Id: 'p1',
      player2Id: 'p2',
    } as never);

    await expect(finishGame('game-1', 'p1')).rejects.toThrow(new ApiError('Game is already finished', 409));
  });

  it('returns the finished game without updating stats when finish is retried by the same winner', async () => {
    const finishedGame = {
      id: 'game-1',
      status: 'FINISHED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p1',
    };
    vi.mocked(prisma.game.findUnique).mockResolvedValue(finishedGame as never);

    await expect(finishGame('game-1', 'p1')).resolves.toEqual(finishedGame);
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('returns a forfeited game without liveData or stat updates when finish is called for its existing winner', async () => {
    const forfeitedGame = {
      id: 'game-1',
      status: 'FORFEITED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p2',
    };
    vi.mocked(prisma.game.findUnique).mockResolvedValue(forfeitedGame as never);

    await expect(finishGame('game-1', 'p2')).resolves.toEqual(forfeitedGame);
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('throws 409 when the game was forfeited with another winner', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'FORFEITED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p2',
    } as never);

    await expect(finishGame('game-1', 'p1')).rejects.toThrow(new ApiError('Game is already finished', 409));
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('returns the stored result when a concurrent finish wins the race', async () => {
    const finishedGame = {
      id: 'game-1',
      status: 'FINISHED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p1',
    };
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce({
        id: 'game-1',
        status: 'IN_PROGRESS',
        player1Id: 'p1',
        player2Id: 'p2',
        winnerId: null,
      } as never)
      .mockResolvedValueOnce(finishedGame as never);
    vi.mocked(prisma.game.update).mockRejectedValue(Object.assign(new Error('Record not found'), { code: 'P2025' }));

    await expect(finishGame('game-1', 'p1', createLiveMatchData())).resolves.toEqual(finishedGame);
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('throws 409 when a concurrent finish stored another winner', async () => {
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce({
        id: 'game-1',
        status: 'IN_PROGRESS',
        player1Id: 'p1',
        player2Id: 'p2',
        winnerId: null,
      } as never)
      .mockResolvedValueOnce({
        id: 'game-1',
        status: 'FINISHED',
        player1Id: 'p1',
        player2Id: 'p2',
        winnerId: 'p2',
      } as never);
    vi.mocked(prisma.game.update).mockRejectedValue(Object.assign(new Error('Record not found'), { code: 'P2025' }));

    await expect(finishGame('game-1', 'p1', createLiveMatchData())).rejects.toThrow(
      new ApiError('Game is already finished', 409),
    );
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('throws 409 when the game has not started', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'PENDING',
      player1Id: 'p1',
      player2Id: 'p2',
    } as never);

    await expect(finishGame('game-1', 'p1')).rejects.toThrow(new ApiError('Game is not in progress', 409));
  });

  it('throws 400 when player 2 has not joined', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'IN_PROGRESS',
      player1Id: 'p1',
      player2Id: null,
    } as never);

    await expect(finishGame('game-1', 'p1')).rejects.toThrow(new ApiError('Game is not ready to finish', 400));
  });

  it('throws 400 when the winner is not a participant', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'IN_PROGRESS',
      player1Id: 'p1',
      player2Id: 'p2',
    } as never);

    await expect(finishGame('game-1', 'p3')).rejects.toThrow(
      new ApiError('Winner is not a participant of this game', 400),
    );
  });

  it('updates the game, persists the live match and player stats inside one transaction', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:10.000Z'));

    try {
      const finishedGame = {
        id: 'game-1',
        status: 'FINISHED',
        player1Id: 'p1',
        player2Id: 'p2',
        winnerId: 'p1',
        startedAt: new Date('2026-01-01T00:00:00.000Z'),
        finishedAt: new Date('2026-01-01T00:00:10.000Z'),
        player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
        player2: { id: 'p2', email: 'p2@example.com', displayName: 'P2' },
        winner: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
      };
      const liveData = createLiveMatchData();
      mockRatingStates(null, null);

      vi.mocked(prisma.game.findUnique).mockResolvedValue({
        id: 'game-1',
        status: 'IN_PROGRESS',
        player1Id: 'p1',
        player2Id: 'p2',
        winnerId: null,
        startedAt: new Date('2026-01-01T00:00:00.000Z'),
        player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
        player2: { id: 'p2', email: 'p2@example.com', displayName: 'P2' },
        winner: null,
      } as never);
      vi.mocked(prisma.game.update).mockResolvedValue(finishedGame as never);
      vi.mocked(prisma.user.update).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);

      const result = await finishGame('game-1', 'p1', liveData);

      expect(result).toEqual(finishedGame);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.game.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'game-1', status: 'IN_PROGRESS' },
          data: {
            status: 'FINISHED',
            finishedAt: new Date('2026-01-01T00:00:10.000Z'),
            winnerId: 'p1',
          },
        }),
      );
      expect(prisma.match.create).toHaveBeenCalledTimes(1);
      expect(prisma.match.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          gameId: 'game-1',
          mode: 'ONLINE',
          status: 'FINISHED',
          source: 'LIVE',
          dataVersion: 1,
          startedAt: new Date('2026-01-01T00:00:00.000Z'),
          finishedAt: new Date('2026-01-01T00:00:10.000Z'),
          durationSec: 10,
          participants: {
            create: [
              expect.objectContaining({
                userId: 'p1',
                side: 'PLAYER1',
                result: 'WIN',
                shots: 5,
                hits: 3,
                misses: 2,
                ratingEligible: true,
                ratingBefore: 1000,
                ratingAfter: 1016,
                ratingDelta: 16,
                finishedAt: new Date('2026-01-01T00:00:10.000Z'),
                hasShots: true,
                hasShipStats: true,
                hasBoards: true,
                hasRating: true,
                shipStats: {
                  create: [
                    { shipSize: 1, count: 0 },
                    { shipSize: 2, count: 0 },
                    { shipSize: 3, count: 0 },
                    { shipSize: 4, count: 0 },
                  ],
                },
                snapshot: {
                  create: {
                    fieldOwnerSide: 'PLAYER1',
                    schemaVersion: 1,
                    board: liveData.player1.board,
                  },
                },
              }),
              expect.objectContaining({
                userId: 'p2',
                side: 'PLAYER2',
                result: 'LOSS',
                shots: 4,
                hits: 1,
                misses: 3,
                ratingEligible: true,
                ratingBefore: 1000,
                ratingAfter: 984,
                ratingDelta: -16,
                finishedAt: new Date('2026-01-01T00:00:10.000Z'),
                hasShots: true,
                hasShipStats: true,
                hasBoards: true,
                hasRating: true,
                shipStats: {
                  create: [
                    { shipSize: 1, count: 0 },
                    { shipSize: 2, count: 0 },
                    { shipSize: 3, count: 0 },
                    { shipSize: 4, count: 0 },
                  ],
                },
                snapshot: {
                  create: {
                    fieldOwnerSide: 'PLAYER2',
                    schemaVersion: 1,
                    board: liveData.player2.board,
                  },
                },
              }),
            ],
          },
          ratingChanges: {
            create: [
              { userId: 'p1', before: 1000, delta: 16, after: 1016 },
              { userId: 'p2', before: 1000, delta: -16, after: 984 },
            ],
          },
        }),
      });
      expect(prisma.ratingState.upsert).toHaveBeenCalledTimes(2);
      expect(prisma.ratingState.upsert).toHaveBeenNthCalledWith(1, {
        where: { userId: 'p1' },
        create: { userId: 'p1', rating: 1016 },
        update: { rating: 1016 },
      });
      expect(prisma.ratingState.upsert).toHaveBeenNthCalledWith(2, {
        where: { userId: 'p2' },
        create: { userId: 'p2', rating: 984 },
        update: { rating: 984 },
      });
      expect(prisma.user.update).toHaveBeenCalledTimes(2);
      expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
        where: { id: 'p1' },
        data: { wins: { increment: 1 } },
      });
      expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
        where: { id: 'p2' },
        data: { losses: { increment: 1 } },
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('awards the win to player 2 and recalculates ratings from existing states', async () => {
    mockRatingStates(1200, 1000);
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'IN_PROGRESS',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: null,
      startedAt: null,
      player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
      player2: { id: 'p2', email: 'p2@example.com', displayName: 'P2' },
      winner: null,
    } as never);
    vi.mocked(prisma.game.update).mockResolvedValue({ id: 'game-1' } as never);
    vi.mocked(prisma.user.update).mockResolvedValue({ id: 'p2' } as never);

    await finishGame('game-1', 'p2', createLiveMatchData());

    expect(prisma.match.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        durationSec: null,
        participants: {
          create: [
            expect.objectContaining({
              userId: 'p1',
              result: 'LOSS',
              ratingBefore: 1200,
              ratingAfter: 1176,
              ratingDelta: -24,
            }),
            expect.objectContaining({
              userId: 'p2',
              result: 'WIN',
              ratingBefore: 1000,
              ratingAfter: 1024,
              ratingDelta: 24,
            }),
          ],
        },
        ratingChanges: {
          create: [
            { userId: 'p1', before: 1200, delta: -24, after: 1176 },
            { userId: 'p2', before: 1000, delta: 24, after: 1024 },
          ],
        },
      }),
    });
    expect(prisma.ratingState.upsert).toHaveBeenNthCalledWith(1, {
      where: { userId: 'p1' },
      create: { userId: 'p1', rating: 1176 },
      update: { rating: 1176 },
    });
    expect(prisma.ratingState.upsert).toHaveBeenNthCalledWith(2, {
      where: { userId: 'p2' },
      create: { userId: 'p2', rating: 1024 },
      update: { rating: 1024 },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'p2' },
      data: { wins: { increment: 1 } },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'p1' },
      data: { losses: { increment: 1 } },
    });
  });

  it('logs a signal and writes nothing when live match data is missing', async () => {
    const loggerError = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'IN_PROGRESS',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: null,
      player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
      player2: { id: 'p2', email: 'p2@example.com', displayName: 'P2' },
      winner: null,
    } as never);

    await expect(finishGame('game-1', 'p1')).rejects.toThrow('Live match data is missing or invalid');
    expect(loggerError).toHaveBeenCalledWith('Live match data is missing or invalid', {
      gameId: 'game-1',
      operation: 'finishGame',
      issues: expect.any(Array),
    });
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('logs a signal and writes nothing when live match data is inconsistent', async () => {
    const loggerError = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const liveData = createLiveMatchData();

    liveData.player1 = { ...liveData.player1, shots: liveData.player1.hits + liveData.player1.misses + 1 };
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'IN_PROGRESS',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: null,
      player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
      player2: { id: 'p2', email: 'p2@example.com', displayName: 'P2' },
      winner: null,
    } as never);

    await expect(finishGame('game-1', 'p1', liveData)).rejects.toThrow('Live match data is missing or invalid');
    expect(loggerError).toHaveBeenCalledWith('Live match data is missing or invalid', {
      gameId: 'game-1',
      operation: 'finishGame',
      issues: expect.any(Array),
    });
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.match.create).not.toHaveBeenCalled();
  });

  it('does not increment stats when match persistence fails', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue({
      id: 'game-1',
      status: 'IN_PROGRESS',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: null,
      startedAt: new Date(),
      player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
      player2: { id: 'p2', email: 'p2@example.com', displayName: 'P2' },
      winner: null,
    } as never);
    vi.mocked(prisma.game.update).mockResolvedValue({ id: 'game-1' } as never);
    vi.mocked(prisma.match.create).mockRejectedValue(new Error('match write failed'));

    await expect(finishGame('game-1', 'p1', createLiveMatchData())).rejects.toThrow('match write failed');
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

const createRoomGame = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'game-1',
  roomCode: 'ABC23456',
  status: 'PENDING',
  player1Id: 'p1',
  player2Id: null,
  winnerId: null,
  startedAt: null,
  finishedAt: null,
  expiresAt: new Date(Date.now() + 60_000),
  player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
  player2: null,
  winner: null,
  ...overrides,
});

const verifiedPlayer = { id: 'p2', emailVerifiedAt: new Date() } as never;

describe('joinGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.user.findUnique).mockResolvedValue(verifiedPlayer);
    vi.mocked(prisma.game.findFirst).mockResolvedValue(null);
  });

  it('throws 404 when the player does not exist', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow('Player not found');
  });

  it('throws 403 when the player email is not verified', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p2', emailVerifiedAt: null } as never);

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow('Email verification is required');
  });

  it('throws 404 when the room does not exist', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(null);

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow('Room not found');
  });

  it('rejects a room that is not pending', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ status: 'IN_PROGRESS' }) as never);

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow('not accepting players');
  });

  it('deletes and rejects an expired room', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({ expiresAt: new Date(Date.now() - 1000) }) as never,
    );
    vi.mocked(prisma.game.deleteMany).mockResolvedValue({ count: 1 });

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow('Room has expired');
    expect(prisma.game.deleteMany).toHaveBeenCalledWith({ where: { id: 'game-1' } });
  });

  it('returns the room for an existing participant', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);

    await expect(joinGame('ABC23456', 'p1')).resolves.toMatchObject({ roomCode: 'ABC23456' });
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.game.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a full room', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ player2Id: 'p3' }) as never);

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow('Room is full');
  });

  it('rejects a player who already has another active game', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);
    vi.mocked(prisma.game.findFirst).mockResolvedValue({ id: 'other-game' } as never);

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow(new ApiError('Player already has an active game', 409));
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.game.updateMany).not.toHaveBeenCalled();
    expect(prisma.game.findFirst).toHaveBeenCalledWith({
      where: {
        status: { in: ['PENDING', 'IN_PROGRESS'] },
        OR: [{ player1Id: 'p2' }, { player2Id: 'p2' }],
        NOT: { id: 'game-1' },
      },
      select: { id: true },
    });
  });

  it('adds the second player via atomic conditional updateMany', async () => {
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame() as never)
      .mockResolvedValueOnce(createRoomGame({ player2Id: 'p2' }) as never);
    vi.mocked(prisma.game.updateMany).mockResolvedValue({ count: 1 });

    await expect(joinGame('ABC23456', 'p2')).resolves.toMatchObject({ player2Id: 'p2' });
    expect(prisma.game.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'game-1',
        status: 'PENDING',
        player2Id: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
      },
      data: { player2Id: 'p2' },
    });
  });

  it('handles lost join CAS race: full room, already joined self, room deleted, non-pending and expired', async () => {
    // 1. Another player took the slot concurrently -> Room is full (409).
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame() as never)
      .mockResolvedValueOnce(createRoomGame({ player2Id: 'p-other' }) as never);
    vi.mocked(prisma.game.updateMany).mockResolvedValueOnce({ count: 0 });
    await expect(joinGame('ABC23456', 'p2')).rejects.toMatchObject({ statusCode: 409, message: 'Room is full' });

    // 2. Parallel request of the same player already joined -> idempotent success.
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame() as never)
      .mockResolvedValueOnce(createRoomGame({ player2Id: 'p2' }) as never);
    vi.mocked(prisma.game.updateMany).mockResolvedValueOnce({ count: 0 });
    await expect(joinGame('ABC23456', 'p2')).resolves.toMatchObject({ player2Id: 'p2' });

    // 3. Room was deleted concurrently (host left) -> 404.
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame() as never)
      .mockResolvedValueOnce(null);
    vi.mocked(prisma.game.updateMany).mockResolvedValueOnce({ count: 0 });
    await expect(joinGame('ABC23456', 'p2')).rejects.toMatchObject({ statusCode: 404, message: 'Room not found' });

    // 4. Room transitioned out of PENDING concurrently -> 409 not accepting.
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame() as never)
      .mockResolvedValueOnce(createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p-other' }) as never);
    vi.mocked(prisma.game.updateMany).mockResolvedValueOnce({ count: 0 });
    await expect(joinGame('ABC23456', 'p2')).rejects.toMatchObject({
      statusCode: 409,
      message: 'Room is not accepting players',
    });

    // 5. Room expired concurrently -> cleaned up via deleteMany and 410.
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame() as never)
      .mockResolvedValueOnce(createRoomGame({ expiresAt: new Date(Date.now() - 50) }) as never);
    vi.mocked(prisma.game.updateMany).mockResolvedValueOnce({ count: 0 });
    vi.mocked(prisma.game.deleteMany).mockResolvedValueOnce({ count: 1 });
    await expect(joinGame('ABC23456', 'p2')).rejects.toMatchObject({ statusCode: 410, message: 'Room has expired' });
    expect(prisma.game.deleteMany).toHaveBeenCalledWith({ where: { id: 'game-1' } });

    // 6. Defensive fallback: slot still free but update failed -> 409 not accepting.
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame() as never)
      .mockResolvedValueOnce(createRoomGame({ expiresAt: null }) as never);
    vi.mocked(prisma.game.updateMany).mockResolvedValueOnce({ count: 0 });
    await expect(joinGame('ABC23456', 'p2')).rejects.toMatchObject({
      statusCode: 409,
      message: 'Room is not accepting players',
    });
  });
});

describe('startGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects a game that is not pending', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ status: 'IN_PROGRESS' }) as never);

    await expect(startGame('game-1')).rejects.toThrow('already started');
  });

  it('requires the second player', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);

    await expect(startGame('game-1')).rejects.toThrow('needs two players');
  });

  it('starts the game and clears its TTL', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ player2Id: 'p2' }) as never);
    vi.mocked(prisma.game.update).mockResolvedValue(createRoomGame({ status: 'IN_PROGRESS' }) as never);

    await startGame('game-1');

    expect(prisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'game-1' },
        data: { status: 'IN_PROGRESS', startedAt: expect.any(Date), expiresAt: null },
      }),
    );
  });
});

describe('leavePendingGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires surrender for an active game', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ status: 'IN_PROGRESS' }) as never);

    await expect(leavePendingGame('game-1', 'p1')).rejects.toThrow('Use surrender');
  });

  it('deletes the room when the host leaves', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);
    vi.mocked(prisma.game.delete).mockResolvedValue(createRoomGame() as never);

    await expect(leavePendingGame('game-1', 'p1')).resolves.toBeNull();
    expect(prisma.game.delete).toHaveBeenCalledWith({ where: { id: 'game-1' } });
  });

  it('rejects a non-participant', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ player2Id: 'p2' }) as never);

    await expect(leavePendingGame('game-1', 'p3')).rejects.toThrow('not a participant');
  });

  it('removes the second player', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ player2Id: 'p2' }) as never);
    vi.mocked(prisma.game.update).mockResolvedValue(createRoomGame() as never);

    await leavePendingGame('game-1', 'p2');

    expect(prisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'game-1' }, data: { player2Id: null } }),
    );
  });
});

describe('surrenderGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.match.create).mockResolvedValue({ id: 'match-1' } as never);
    vi.mocked(prisma.ratingState.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.ratingState.upsert).mockResolvedValue({} as never);
  });

  it('throws 404 when the game does not exist', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(null);

    await expect(surrenderGame('missing', 'p1')).rejects.toThrow('Game not found');
  });

  it('requires a game in progress', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);

    await expect(surrenderGame('game-1', 'p1')).rejects.toThrow('not in progress');
  });

  it('requires two players', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame({ status: 'IN_PROGRESS' }) as never);

    await expect(surrenderGame('game-1', 'p1')).rejects.toThrow('needs two players');
  });

  it('rejects a non-participant', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p2' }) as never,
    );

    await expect(surrenderGame('game-1', 'p3')).rejects.toThrow('not a participant');
  });

  it('finishes the game as a forfeit and updates statistics in one transaction', async () => {
    const liveData = createLiveMatchData();
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p2', startedAt: new Date() }) as never,
    );
    vi.mocked(prisma.game.update).mockResolvedValue(createRoomGame({ status: 'FORFEITED' }) as never);
    vi.mocked(prisma.user.update).mockResolvedValue(verifiedPlayer);

    await surrenderGame('game-1', 'p1', liveData);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'game-1', status: 'IN_PROGRESS' },
        data: expect.objectContaining({ status: 'FORFEITED', winnerId: 'p2' }),
      }),
    );
    expect(prisma.match.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        gameId: 'game-1',
        mode: 'ONLINE',
        status: 'FORFEITED',
        source: 'LIVE',
        dataVersion: 1,
        durationSec: expect.any(Number),
        participants: {
          create: [
            expect.objectContaining({
              userId: 'p1',
              side: 'PLAYER1',
              result: 'LOSS',
              ratingEligible: true,
              ratingBefore: 1000,
              ratingAfter: 984,
              ratingDelta: -16,
              hasRating: true,
            }),
            expect.objectContaining({
              userId: 'p2',
              side: 'PLAYER2',
              result: 'WIN',
              ratingEligible: true,
              ratingBefore: 1000,
              ratingAfter: 1016,
              ratingDelta: 16,
              hasRating: true,
            }),
          ],
        },
        ratingChanges: {
          create: [
            { userId: 'p1', before: 1000, delta: -16, after: 984 },
            { userId: 'p2', before: 1000, delta: 16, after: 1016 },
          ],
        },
      }),
    });
    expect(prisma.ratingState.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.ratingState.upsert).toHaveBeenNthCalledWith(1, {
      where: { userId: 'p1' },
      create: { userId: 'p1', rating: 984 },
      update: { rating: 984 },
    });
    expect(prisma.ratingState.upsert).toHaveBeenNthCalledWith(2, {
      where: { userId: 'p2' },
      create: { userId: 'p2', rating: 1016 },
      update: { rating: 1016 },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'p2' },
      data: { wins: { increment: 1 } },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'p1' },
      data: { losses: { increment: 1 } },
    });
  });

  it('awards the win to player 1 when player 2 surrenders', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p2' }) as never,
    );
    vi.mocked(prisma.game.update).mockResolvedValue(createRoomGame({ status: 'FORFEITED' }) as never);
    vi.mocked(prisma.user.update).mockResolvedValue(verifiedPlayer);

    await surrenderGame('game-1', 'p2', createLiveMatchData());

    expect(prisma.match.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'FORFEITED',
        participants: {
          create: [
            expect.objectContaining({ userId: 'p1', result: 'WIN', ratingDelta: 16 }),
            expect.objectContaining({ userId: 'p2', result: 'LOSS', ratingDelta: -16 }),
          ],
        },
      }),
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'p1' },
      data: { wins: { increment: 1 } },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'p2' },
      data: { losses: { increment: 1 } },
    });
  });

  it('logs a signal and writes nothing when surrender live data is missing', async () => {
    const loggerError = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p2' }) as never,
    );

    await expect(surrenderGame('game-1', 'p1')).rejects.toThrow('Live match data is missing or invalid');
    expect(loggerError).toHaveBeenCalledWith('Live match data is missing or invalid', {
      gameId: 'game-1',
      operation: 'surrenderGame',
      issues: expect.any(Array),
    });
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('returns the forfeited game without updating stats when surrender is retried', async () => {
    const forfeitedGame = createRoomGame({
      status: 'FORFEITED',
      player2Id: 'p2',
      winnerId: 'p2',
      finishedAt: new Date(),
    });
    vi.mocked(prisma.game.findUnique).mockResolvedValue(forfeitedGame as never);

    await expect(surrenderGame('game-1', 'p1')).resolves.toEqual(forfeitedGame);
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('returns a shot-finished game without liveData or stat updates when the losing player repeats surrender', async () => {
    const finishedGame = createRoomGame({
      status: 'FINISHED',
      player2Id: 'p2',
      winnerId: 'p2',
      finishedAt: new Date(),
    });
    vi.mocked(prisma.game.findUnique).mockResolvedValue(finishedGame as never);

    await expect(surrenderGame('game-1', 'p1')).resolves.toEqual(finishedGame);
    expect(prisma.game.update).not.toHaveBeenCalled();
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('throws 409 when the opponent already surrendered the game', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({
        status: 'FORFEITED',
        player2Id: 'p2',
        winnerId: 'p2',
        finishedAt: new Date(),
      }) as never,
    );

    await expect(surrenderGame('game-1', 'p2')).rejects.toThrow('Game is already finished');
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('returns the stored result when a concurrent surrender wins the race', async () => {
    const forfeitedGame = createRoomGame({
      status: 'FORFEITED',
      player2Id: 'p2',
      winnerId: 'p2',
      finishedAt: new Date(),
    });
    vi.mocked(prisma.game.findUnique)
      .mockResolvedValueOnce(createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p2' }) as never)
      .mockResolvedValueOnce(forfeitedGame as never);
    vi.mocked(prisma.game.update).mockRejectedValue(Object.assign(new Error('Record not found'), { code: 'P2025' }));

    await expect(surrenderGame('game-1', 'p1', createLiveMatchData())).resolves.toEqual(forfeitedGame);
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

describe('closeGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws 404 when the game does not exist', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(null);

    await expect(closeGame('missing')).rejects.toThrow('Game not found');
  });

  it('requires a game in progress', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);

    await expect(closeGame('game-1')).rejects.toThrow('not in progress');
  });

  it('finishes without a winner and does not update statistics', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p2' }) as never,
    );
    vi.mocked(prisma.game.update).mockResolvedValue(createRoomGame({ status: 'FINISHED' }) as never);

    await closeGame('game-1');

    expect(prisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'game-1' },
        data: expect.objectContaining({ status: 'FINISHED', winnerId: null, finishedAt: expect.any(Date) }),
        include: expect.any(Object),
      }),
    );
    expect(prisma.match.create).not.toHaveBeenCalled();
    expect(prisma.ratingState.upsert).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

describe('cleanupExpiredRooms', () => {
  it('deletes expired pending rooms and returns their count', async () => {
    vi.mocked(prisma.game.deleteMany).mockResolvedValue({ count: 3 });
    const now = new Date();

    await expect(cleanupExpiredRooms(now)).resolves.toBe(3);
    expect(prisma.game.deleteMany).toHaveBeenCalledWith({
      where: { status: 'PENDING', expiresAt: { lte: now } },
    });
  });
});
