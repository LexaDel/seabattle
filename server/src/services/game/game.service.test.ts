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
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  };

  return { prisma: mockPrisma };
});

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

    await expect(finishGame('game-1', 'p1')).resolves.toEqual(finishedGame);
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

    await expect(finishGame('game-1', 'p1')).rejects.toThrow(new ApiError('Game is already finished', 409));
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
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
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
    vi.mocked(prisma.game.delete).mockResolvedValue(createRoomGame() as never);

    await expect(joinGame('ABC23456', 'p2')).rejects.toThrow('Room has expired');
    expect(prisma.game.delete).toHaveBeenCalledWith({ where: { id: 'game-1' } });
  });

  it('returns the room for an existing participant', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);

    await expect(joinGame('ABC23456', 'p1')).resolves.toMatchObject({ roomCode: 'ABC23456' });
    expect(prisma.game.update).not.toHaveBeenCalled();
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
    expect(prisma.game.findFirst).toHaveBeenCalledWith({
      where: {
        status: { in: ['PENDING', 'IN_PROGRESS'] },
        OR: [{ player1Id: 'p2' }, { player2Id: 'p2' }],
        NOT: { id: 'game-1' },
      },
      select: { id: true },
    });
  });

  it('adds the second player', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(createRoomGame() as never);
    vi.mocked(prisma.game.update).mockResolvedValue(createRoomGame({ player2Id: 'p2' }) as never);

    await expect(joinGame('ABC23456', 'p2')).resolves.toMatchObject({ player2Id: 'p2' });
    expect(prisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'game-1' }, data: { player2Id: 'p2' } }),
    );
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

  it('finishes the game as a forfeit and updates statistics', async () => {
    vi.mocked(prisma.game.findUnique).mockResolvedValue(
      createRoomGame({ status: 'IN_PROGRESS', player2Id: 'p2' }) as never,
    );
    vi.mocked(prisma.game.update).mockResolvedValue(createRoomGame({ status: 'FORFEITED' }) as never);
    vi.mocked(prisma.user.update).mockResolvedValue(verifiedPlayer);

    await surrenderGame('game-1', 'p1');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.game.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FORFEITED', winnerId: 'p2' }),
      }),
    );
    expect(prisma.user.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'p2' },
      data: { wins: { increment: 1 } },
    });
    expect(prisma.user.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'p1' },
      data: { losses: { increment: 1 } },
    });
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

    await expect(surrenderGame('game-1', 'p1')).resolves.toEqual(forfeitedGame);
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
