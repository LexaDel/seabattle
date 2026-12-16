import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma.js', () => {
  const mockPrisma = {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    game: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  };

  return { prisma: mockPrisma };
});

import { prisma } from '../prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { createGame, finishGame, getGame } from './game.service.js';

describe('createGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
      new ApiError('Email verification is required for online play and statistics', 403),
    );
    expect(prisma.game.create).not.toHaveBeenCalled();
  });

  it('throws 403 when player 2 has not verified the email', async () => {
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce({ id: 'p1', emailVerifiedAt: new Date() } as never)
      .mockResolvedValueOnce({ id: 'p2', emailVerifiedAt: null } as never);

    await expect(createGame({ player1Id: 'p1', player2Id: 'p2' })).rejects.toThrow(
      new ApiError('Email verification is required for online play and statistics', 403),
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

  it('creates a game with a 6-character room code', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);
    vi.mocked(prisma.game.create).mockResolvedValue({
      id: 'game-1',
      roomCode: 'ABCDEF',
      player1Id: 'p1',
      player2Id: null,
      status: 'PENDING',
    } as never);

    const game = await createGame({ player1Id: 'p1' });

    expect(game.roomCode).toHaveLength(6);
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

  it('updates the game and player stats inside a transaction', async () => {
    const finishedGame = {
      id: 'game-1',
      status: 'FINISHED',
      player1Id: 'p1',
      player2Id: 'p2',
      winnerId: 'p1',
      player1: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
      player2: { id: 'p2', email: 'p2@example.com', displayName: 'P2' },
      winner: { id: 'p1', email: 'p1@example.com', displayName: 'P1' },
    };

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
    vi.mocked(prisma.game.update).mockResolvedValue(finishedGame as never);
    vi.mocked(prisma.user.update).mockResolvedValue({ id: 'p1', emailVerifiedAt: new Date() } as never);

    const result = await finishGame('game-1', 'p1');

    expect(result).toEqual(finishedGame);
    expect(prisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'FINISHED',
          winnerId: 'p1',
        }),
      }),
    );
    expect(prisma.user.update).toHaveBeenCalledTimes(2);
    expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'p1' },
      data: { wins: { increment: 1 } },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'p2' },
      data: { losses: { increment: 1 } },
    });
  });

  it('awards the win to player 2', async () => {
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
    vi.mocked(prisma.game.update).mockResolvedValue({ id: 'game-1' } as never);
    vi.mocked(prisma.user.update).mockResolvedValue({ id: 'p2' } as never);

    await finishGame('game-1', 'p2');

    expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'p2' },
      data: { wins: { increment: 1 } },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'p1' },
      data: { losses: { increment: 1 } },
    });
  });
});
