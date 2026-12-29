import { createRandom, getShipPlacement, ORIENTATION } from '@seabattle/game-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../game/game.service.js', () => ({
  cleanupExpiredRooms: vi.fn(),
  closeGame: vi.fn(),
  createGame: vi.fn(),
  finishGame: vi.fn(),
  getGameByRoomCode: vi.fn(),
  joinGame: vi.fn(),
  leavePendingGame: vi.fn(),
  startGame: vi.fn(),
  surrenderGame: vi.fn(),
}));

import type { RoomMeta } from './room.model.js';

import { logger } from '../../logger.js';
import {
  cleanupExpiredRooms,
  closeGame,
  createGame,
  finishGame,
  getGameByRoomCode,
  joinGame,
  leavePendingGame,
  startGame,
  surrenderGame,
} from '../game/game.service.js';
import { getOwnFieldSource, getTargetPlayer } from './room.battle.js';
import { RoomService } from './room.service.js';

const createGameState = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'game-1',
  roomCode: 'ABC23456',
  player1Id: 'user-1',
  player2Id: null,
  winnerId: null,
  status: 'PENDING',
  startedAt: null,
  finishedAt: null,
  expiresAt: new Date(Date.now() + 60_000),
  player1: { id: 'user-1', email: 'host@example.com', displayName: 'Host' },
  player2: null,
  winner: null,
  ...overrides,
});

const withPlayers = (overrides: Partial<Record<string, unknown>> = {}) =>
  createGameState({
    player2Id: 'user-2',
    player2: { id: 'user-2', email: 'guest@example.com', displayName: 'Guest' },
    ...overrides,
  });

const VALID_SHIPS = [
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

const VALID_PAYLOAD = { roomCode: 'ABC23456', ships: VALID_SHIPS };

async function startPlacementPhase(service: RoomService): Promise<void> {
  await service.createRoom('user-1', 'socket-1');
  await service.joinRoom('ABC23456', 'user-2', 'socket-2');
  await service.setReady('ABC23456', 'user-1', true);
  await service.setReady('ABC23456', 'user-2', true);
  await service.startRoom('ABC23456', 'user-1');
}

async function flushPromises(): Promise<void> {
  for (let index = 0; index < 5; index += 1) {
    await Promise.resolve();
  }
}

const hasRoomInStore = (service: RoomService, roomCode: string): boolean =>
  (service as unknown as { store: { get(code: string): unknown } }).store.get(roomCode) !== undefined;

async function startBattle(service: RoomService): Promise<void> {
  await startPlacementPhase(service);
  await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);
  await service.submitPlacement('ABC23456', 'user-2', VALID_PAYLOAD);
}

describe('RoomService', () => {
  let service: RoomService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new RoomService(60_000, 1_000);
    vi.mocked(createGame).mockResolvedValue(createGameState() as never);
    vi.mocked(joinGame).mockResolvedValue(withPlayers() as never);
    vi.mocked(startGame).mockResolvedValue(withPlayers({ status: 'IN_PROGRESS', startedAt: new Date() }) as never);
    vi.mocked(finishGame).mockResolvedValue(
      withPlayers({ status: 'FINISHED', winnerId: 'user-1', finishedAt: new Date() }) as never,
    );
    vi.mocked(leavePendingGame).mockResolvedValue(createGameState() as never);
    vi.mocked(surrenderGame).mockResolvedValue(
      withPlayers({ status: 'FORFEITED', winnerId: 'user-2', finishedAt: new Date() }) as never,
    );
    vi.mocked(closeGame).mockResolvedValue(withPlayers({ status: 'FINISHED', finishedAt: new Date() }) as never);
    vi.mocked(cleanupExpiredRooms).mockResolvedValue(0);
  });

  it('creates a room with a TTL and a connected host', async () => {
    const view = await service.createRoom('user-1', 'socket-1');

    expect(createGame).toHaveBeenCalledWith({
      player1Id: 'user-1',
      expiresAt: expect.any(Date) as unknown as Date,
    });
    expect(view).toMatchObject({
      roomCode: 'ABC23456',
      status: 'PENDING',
      players: [{ id: 'user-1', displayName: 'Host', ready: false, connected: true }],
    });
  });

  it('joins a second player and normalizes the room code', async () => {
    await service.createRoom('user-1', 'socket-1');

    const view = await service.joinRoom('abc23456', 'user-2', 'socket-2');

    expect(joinGame).toHaveBeenCalledWith('ABC23456', 'user-2');
    expect(view.players).toHaveLength(2);
    expect(view.players[1]).toMatchObject({ id: 'user-2', ready: false, connected: true });
  });

  it('restores a room from the database when it is absent in memory', async () => {
    vi.mocked(getGameByRoomCode).mockResolvedValue(withPlayers() as never);

    const view = await service.reconnectRoom('ABC23456', 'user-2', 'socket-2');

    expect(getGameByRoomCode).toHaveBeenCalledWith('ABC23456');
    expect(view.players).toHaveLength(2);
    expect(view.players[1].connected).toBe(true);
  });

  it('returns a restored PENDING room to the lobby with reset readiness and no placement', async () => {
    vi.mocked(getGameByRoomCode).mockResolvedValue(withPlayers() as never);

    const view = await service.reconnectRoom('ABC23456', 'user-2', 'socket-2');

    expect(view.status).toBe('PENDING');
    expect(view.game).toBeNull();
    expect(view.placement).toBeNull();
    expect(view.players).toEqual([
      { id: 'user-1', displayName: 'Host', ready: false, connected: false },
      { id: 'user-2', displayName: 'Guest', ready: false, connected: true },
    ]);

    const hostView = await service.setReady('ABC23456', 'user-1', true);
    expect(hostView.players[0].ready).toBe(true);
  });

  it('updates readiness in both directions', async () => {
    await service.createRoom('user-1', 'socket-1');

    expect((await service.setReady('ABC23456', 'user-1', true)).players[0].ready).toBe(true);
    expect((await service.setReady('ABC23456', 'user-1', false)).players[0].ready).toBe(false);
  });

  it('rejects readiness from a non-participant', async () => {
    await service.createRoom('user-1', 'socket-1');

    await expect(service.setReady('ABC23456', 'user-3', true)).rejects.toThrow('not a participant');
  });

  it('rejects readiness after the game has started', async () => {
    vi.mocked(createGame).mockResolvedValue(withPlayers({ status: 'IN_PROGRESS' }) as never);
    await service.createRoom('user-1', 'socket-1');

    await expect(service.setReady('ABC23456', 'user-1', true)).rejects.toThrow('already started');
  });

  it('allows only the host to start', async () => {
    await service.createRoom('user-1', 'socket-1');
    await service.joinRoom('ABC23456', 'user-2', 'socket-2');

    await expect(service.startRoom('ABC23456', 'user-2')).rejects.toThrow('Only the room host');
  });

  it('requires two players and readiness from both', async () => {
    await service.createRoom('user-1', 'socket-1');

    await expect(service.startRoom('ABC23456', 'user-1')).rejects.toThrow('needs two players');

    await service.joinRoom('ABC23456', 'user-2', 'socket-2');
    await service.setReady('ABC23456', 'user-1', true);

    await expect(service.startRoom('ABC23456', 'user-1')).rejects.toThrow('Both players must be ready');
  });

  it('rejects readiness changes after the placement phase starts', async () => {
    await service.createRoom('user-1', 'socket-1');
    await service.joinRoom('ABC23456', 'user-2', 'socket-2');
    await service.setReady('ABC23456', 'user-1', true);
    await service.setReady('ABC23456', 'user-2', true);
    await service.startRoom('ABC23456', 'user-1');

    await expect(service.setReady('ABC23456', 'user-1', false)).rejects.toThrow('already started');
    await expect(service.setReady('ABC23456', 'user-2', false)).rejects.toThrow('already started');
  });

  it('rejects starting the placement phase twice', async () => {
    await service.createRoom('user-1', 'socket-1');
    await service.joinRoom('ABC23456', 'user-2', 'socket-2');
    await service.setReady('ABC23456', 'user-1', true);
    await service.setReady('ABC23456', 'user-2', true);
    await service.startRoom('ABC23456', 'user-1');

    await expect(service.startRoom('ABC23456', 'user-1')).rejects.toThrow('already started');
  });

  it('starts the placement phase when both players are ready without starting the battle', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      await service.createRoom('user-1', 'socket-1');
      await service.joinRoom('ABC23456', 'user-2', 'socket-2');
      await service.setReady('ABC23456', 'user-1', true);
      await service.setReady('ABC23456', 'user-2', true);

      const view = await service.startRoom('ABC23456', 'user-1');

      expect(view.status).toBe('PENDING');
      expect(view.game).toBeNull();
      expect(view.placement).toEqual({
        deadline: new Date(Date.now() + 5_000).toISOString(),
        readyPlayerIds: [],
      });
      expect(startGame).not.toHaveBeenCalled();
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('accepts a placement in the active placement phase without exposing coordinates', async () => {
    await startPlacementPhase(service);

    const view = await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);

    expect(view.status).toBe('PENDING');
    expect(view.game).toBeNull();
    expect(view.placement).toEqual({
      deadline: expect.any(String),
      readyPlayerIds: ['user-1'],
    });
    expect(view.placement).not.toHaveProperty('ships');
    expect(JSON.stringify(view)).not.toContain('orientation');
  });

  it('updates readyPlayerIds after the first accepted fleet without exposing coordinates', async () => {
    await startPlacementPhase(service);

    const view = await service.submitPlacement('ABC23456', 'user-2', VALID_PAYLOAD);

    expect(view.placement?.readyPlayerIds).toEqual(['user-2']);
    expect(Object.keys(view.placement!)).toEqual(['deadline', 'readyPlayerIds']);
    expect(view).toMatchObject({ status: 'PENDING', game: null });
    expect(JSON.stringify(view)).not.toContain('ships');
    expect(JSON.stringify(view)).not.toContain('orientation');
    expect(startGame).not.toHaveBeenCalled();
  });

  it('starts the battle after both fleets are accepted and notifies players', async () => {
    await startPlacementPhase(service);
    const listener = vi.fn();
    service.setGameStateListener(listener);
    await service.submitPlacement('ABC23456', 'user-2', VALID_PAYLOAD);

    const view = await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);

    expect(startGame).toHaveBeenCalledWith('game-1');
    expect(view.status).toBe('IN_PROGRESS');
    expect(view.placement).toBeNull();
    expect(view.game).toMatchObject({
      currentTurnUserId: 'user-1',
      winnerId: null,
    });
    expect(view.game?.turnDeadline).toBeTypeOf('string');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ userId: 'user-1' }),
        expect.objectContaining({ userId: 'user-2' }),
      ]),
    );
    expect(
      service
        .getPlayerGameView('ABC23456', 'user-1')
        ?.ownField.rows.flatMap((row) => row.cells)
        .filter((cell) => cell.ship !== -1),
    ).toHaveLength(20);
  });

  it('rejects placement from a non-participant', async () => {
    await startPlacementPhase(service);

    await expect(service.submitPlacement('ABC23456', 'user-3', VALID_PAYLOAD)).rejects.toThrow('not a participant');
  });

  it('rejects placement when the placement phase is not active', async () => {
    await service.createRoom('user-1', 'socket-1');

    await expect(service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD)).rejects.toThrow(
      'Placement phase is not active',
    );
  });

  it('rejects a repeated placement and keeps the previously saved fleet', async () => {
    await startPlacementPhase(service);
    await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);

    const internals = service as unknown as {
      store: { get(code: string): RoomMeta | undefined };
    };
    const saved = internals.store.get('ABC23456')?.placement?.placements.get('user-1');
    expect(saved).toBeDefined();

    await expect(
      service.submitPlacement('ABC23456', 'user-1', {
        roomCode: 'ABC23456',
        ships: VALID_SHIPS.map((ship) => (ship.id === 0 ? { ...ship, x: 5, y: 5 } : ship)),
      }),
    ).rejects.toThrow('Placement has already been submitted');

    const placementAfterRetry = internals.store.get('ABC23456')?.placement?.placements.get('user-1');
    expect(placementAfterRetry).toBe(saved);
    expect(getShipPlacement(placementAfterRetry!.field, 0)).toEqual({
      x: 3,
      y: 5,
      orientation: ORIENTATION.HORIZONTAL,
      size: 1,
    });
    expect((await service.reconnectRoom('ABC23456', 'user-1', 'socket-3')).placement?.readyPlayerIds).toEqual([
      'user-1',
    ]);
  });

  it('auto-fills a missing fleet on deadline and keeps the confirmed placement', async () => {
    vi.useFakeTimers();

    try {
      const rng = vi.fn(createRandom(42));
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000, rng);
      await startPlacementPhase(service);
      await service.submitPlacement('ABC23456', 'user-2', VALID_PAYLOAD);

      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      const meta = internals.store.get('ABC23456')!;
      const confirmedPlacement = meta.placement!.placements.get('user-2')!;
      const listener = vi.fn();
      service.setGameStateListener(listener);

      await vi.advanceTimersByTimeAsync(5_000);

      expect(startGame).toHaveBeenCalledTimes(1);
      expect(rng).toHaveBeenCalled();
      expect(meta.game.status).toBe('IN_PROGRESS');
      expect(meta.placement).toBeUndefined();
      expect(meta.placementTimer).toBeUndefined();
      expect(getTargetPlayer(meta.battle!, 'user-1').field).toBe(confirmedPlacement.field);
      expect(getTargetPlayer(meta.battle!, 'user-1').ships).toBe(confirmedPlacement.ships);
      expect(
        getOwnFieldSource(meta.battle!, 'user-2', 'user-1')
          .field.flatMap((row) => row.cells)
          .filter((cell) => cell.ship !== -1),
      ).toHaveLength(20);
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('auto-fills both fleets on deadline when nobody confirmed placement', async () => {
    vi.useFakeTimers();

    try {
      const rng = vi.fn(createRandom(7));
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000, rng);
      await startPlacementPhase(service);

      await vi.advanceTimersByTimeAsync(4_999);
      expect(startGame).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);

      expect(startGame).toHaveBeenCalledTimes(1);
      expect(rng).toHaveBeenCalled();
      expect(service.getGameState('ABC23456')?.status).toBe('IN_PROGRESS');
      expect(
        service
          .getPlayerGameView('ABC23456', 'user-1')!
          .ownField.rows.flatMap((row) => row.cells)
          .filter((cell) => cell.ship !== -1),
      ).toHaveLength(20);
      expect(
        service
          .getPlayerGameView('ABC23456', 'user-2')!
          .ownField.rows.flatMap((row) => row.cells)
          .filter((cell) => cell.ship !== -1),
      ).toHaveLength(20);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('clears the placement timer after both fleets are confirmed', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      await startPlacementPhase(service);
      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);
      expect(internals.store.get('ABC23456')?.placementTimer).toBeDefined();

      await service.submitPlacement('ABC23456', 'user-2', VALID_PAYLOAD);

      expect(internals.store.get('ABC23456')?.placementTimer).toBeUndefined();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(startGame).toHaveBeenCalledTimes(1);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('starts the battle only once when the last placement races the timeout', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      let resolveStartGame!: (value: unknown) => void;
      const pendingStartGame = new Promise((resolve) => {
        resolveStartGame = resolve;
      });
      vi.mocked(startGame).mockReturnValue(pendingStartGame as never);
      await startPlacementPhase(service);
      await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);

      const secondSubmission = service.submitPlacement('ABC23456', 'user-2', VALID_PAYLOAD);
      await flushPromises();

      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      const meta = internals.store.get('ABC23456')!;
      expect(startGame).toHaveBeenCalledTimes(1);
      expect(meta.placement?.finishing).toBe(true);
      expect(meta.placementTimer).toBeUndefined();

      await vi.advanceTimersByTimeAsync(5_000);
      expect(startGame).toHaveBeenCalledTimes(1);
      expect(meta.game.status).toBe('PENDING');

      resolveStartGame(withPlayers({ status: 'IN_PROGRESS', startedAt: new Date() }));
      const view = await secondSubmission;

      expect(view.status).toBe('IN_PROGRESS');
      expect(view.placement).toBeNull();
      expect(meta.placement).toBeUndefined();
      expect(startGame).toHaveBeenCalledTimes(1);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('rejects a late placement while the timeout transition is finishing', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      let resolveStartGame!: (value: unknown) => void;
      const pendingStartGame = new Promise((resolve) => {
        resolveStartGame = resolve;
      });
      vi.mocked(startGame).mockReturnValue(pendingStartGame as never);
      await startPlacementPhase(service);

      await vi.advanceTimersByTimeAsync(5_000);

      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      const meta = internals.store.get('ABC23456')!;
      expect(startGame).toHaveBeenCalledTimes(1);
      expect(meta.placement?.finishing).toBe(true);

      await expect(service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD)).rejects.toThrow(
        'Placement phase is not active',
      );
      expect(meta.placement?.placements.size).toBe(0);

      resolveStartGame(withPlayers({ status: 'IN_PROGRESS', startedAt: new Date() }));
      await flushPromises();

      expect(meta.game.status).toBe('IN_PROGRESS');
      expect(meta.placement).toBeUndefined();
      expect(startGame).toHaveBeenCalledTimes(1);
      expect(
        meta.battle?.players
          .get('user-1')
          ?.field.flatMap((row) => row.cells)
          .filter((cell) => cell.ship !== -1),
      ).toHaveLength(20);
      expect(
        meta.battle?.players
          .get('user-2')
          ?.field.flatMap((row) => row.cells)
          .filter((cell) => cell.ship !== -1),
      ).toHaveLength(20);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('ignores stale placement timeout callbacks', async () => {
    service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
    await startPlacementPhase(service);

    const internals = service as unknown as {
      store: { get(code: string): RoomMeta | undefined };
      expirePlacement(meta: RoomMeta, placement: NonNullable<RoomMeta['placement']>, deadline: number): Promise<void>;
    };
    const meta = internals.store.get('ABC23456')!;
    const stalePlacement = meta.placement!;
    const replacementPlacement = { ...stalePlacement, placements: new Map(), finishing: false };
    meta.placement = replacementPlacement;

    await internals.expirePlacement(meta, stalePlacement, stalePlacement.deadline);
    await internals.expirePlacement(meta, replacementPlacement, stalePlacement.deadline + 1);

    expect(startGame).not.toHaveBeenCalled();
    service.stopCleanup();
  });

  it('clears the placement timer when a room is removed before the deadline', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      await startPlacementPhase(service);
      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      expect(internals.store.get('ABC23456')?.placementTimer).toBeDefined();
      vi.mocked(leavePendingGame).mockResolvedValue(null);

      const result = await service.leaveRoom('ABC23456', 'user-1', 'socket-1');
      expect(result).toEqual({ closed: true, roomCode: 'ABC23456' });
      expect(internals.store.get('ABC23456')).toBeUndefined();

      await vi.advanceTimersByTimeAsync(10_000);
      expect(startGame).not.toHaveBeenCalled();
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('clears placement timers on stopCleanup', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      await startPlacementPhase(service);
      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      expect(internals.store.get('ABC23456')?.placementTimer).toBeDefined();

      service.stopCleanup();

      expect(internals.store.get('ABC23456')?.placementTimer).toBeUndefined();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(startGame).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the placement deadline running when a player disconnects and auto-fills their fleet', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      await startPlacementPhase(service);
      const submitted = await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);
      const deadline = submitted.placement!.deadline;

      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      const meta = internals.store.get('ABC23456')!;
      const confirmedPlacement = meta.placement!.placements.get('user-1')!;

      const disconnected = service.disconnectSocket('socket-2');

      expect(disconnected?.view.placement?.deadline).toBe(deadline);
      expect(meta.pause).toBeUndefined();
      expect(meta.placementTimer).toBeDefined();
      expect(surrenderGame).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(5_000);

      expect(startGame).toHaveBeenCalledTimes(1);
      expect(meta.game.status).toBe('IN_PROGRESS');
      expect(meta.pause).toBeUndefined();
      expect(getTargetPlayer(meta.battle!, 'user-2').field).toBe(confirmedPlacement.field);
      expect(getTargetPlayer(meta.battle!, 'user-2').ships).toBe(confirmedPlacement.ships);
      expect(
        getOwnFieldSource(meta.battle!, 'user-1', 'user-2')
          .field.flatMap((row) => row.cells)
          .filter((cell) => cell.ship !== -1),
      ).toHaveLength(20);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('returns the current placement deadline and readyPlayerIds on reconnect', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      await startPlacementPhase(service);
      const submitted = await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);
      const deadline = submitted.placement!.deadline;
      service.disconnectSocket('socket-1');
      service.disconnectSocket('socket-2');
      await vi.advanceTimersByTimeAsync(1_000);

      const confirmedView = await service.reconnectRoom('ABC23456', 'user-1', 'socket-3');
      const unconfirmedView = await service.reconnectRoom('ABC23456', 'user-2', 'socket-4');

      expect(confirmedView.placement).toEqual({
        deadline,
        readyPlayerIds: ['user-1'],
      });
      expect(unconfirmedView.placement).toEqual({
        deadline,
        readyPlayerIds: ['user-1'],
      });
      expect(confirmedView.status).toBe('PENDING');
      expect(confirmedView.game).toBeNull();
      expect(JSON.stringify(confirmedView)).not.toContain('orientation');
      expect(JSON.stringify(unconfirmedView)).not.toContain('ships');
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('returns the remaining player to the lobby when the guest leaves during placement', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000, 5_000);
      await startPlacementPhase(service);
      await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);
      const internals = service as unknown as {
        store: { get(code: string): RoomMeta | undefined };
      };
      const meta = internals.store.get('ABC23456')!;
      vi.mocked(leavePendingGame).mockResolvedValue(createGameState() as never);

      const result = await service.leaveRoom('ABC23456', 'user-2', 'socket-2');

      expect(result.closed).toBe(false);
      if (!result.closed) {
        expect(result.view.placement).toBeNull();
        expect(result.view.players).toHaveLength(1);
        expect(result.view.players[0]).toMatchObject({ id: 'user-1', ready: true });
      }
      expect(meta.placement).toBeUndefined();
      expect(meta.placementTimer).toBeUndefined();
      expect(meta.ready.has('user-2')).toBe(false);

      await vi.advanceTimersByTimeAsync(10_000);
      expect(startGame).not.toHaveBeenCalled();
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('rejects invalid ship placement on the server', async () => {
    await startPlacementPhase(service);

    await expect(
      service.submitPlacement('ABC23456', 'user-1', {
        roomCode: 'ABC23456',
        ships: VALID_SHIPS.map((ship) => (ship.id === 0 ? { ...ship, x: 0, y: 0 } : ship)),
      }),
    ).rejects.toThrow('Invalid placement for ship 0');
  });

  it('rejects starting an already started game', async () => {
    vi.mocked(getGameByRoomCode).mockResolvedValue(withPlayers({ status: 'IN_PROGRESS' }) as never);

    await expect(service.startRoom('ABC23456', 'user-1')).rejects.toThrow('already started');
  });

  it('removes the second player from a pending room', async () => {
    await service.createRoom('user-1', 'socket-1');
    await service.joinRoom('ABC23456', 'user-2', 'socket-2');

    const result = await service.leaveRoom('ABC23456', 'user-2', 'socket-2');

    expect(result.closed).toBe(false);
    if (!result.closed) {
      expect(result.view.players).toHaveLength(1);
    }
  });

  it('closes a pending room when the host leaves', async () => {
    await service.createRoom('user-1', 'socket-1');
    vi.mocked(leavePendingGame).mockResolvedValue(null);

    const result = await service.leaveRoom('ABC23456', 'user-1', 'socket-1');

    expect(result).toEqual({ closed: true, roomCode: 'ABC23456' });
    expect(service.disconnectSocket('socket-1')).toBeNull();
  });

  it('rejects reconnect for a non-participant', async () => {
    await service.createRoom('user-1', 'socket-1');

    await expect(service.reconnectRoom('ABC23456', 'user-3', 'socket-3')).rejects.toThrow('not a participant');
  });

  it('rejects reconnect to a closed room', async () => {
    vi.mocked(getGameByRoomCode).mockResolvedValue(withPlayers({ status: 'FINISHED' }) as never);

    await expect(service.reconnectRoom('ABC23456', 'user-1', 'socket-1')).rejects.toThrow('Room is closed');
  });

  it('surrenders an active game and removes its room state', async () => {
    await startBattle(service);

    const view = await service.surrenderRoom('ABC23456', 'user-1');

    expect(view.status).toBe('FORFEITED');
    expect(view.winnerId).toBe('user-2');
    expect(service.disconnectSocket('socket-1')).toBeNull();
  });

  it('returns the forfeited view when surrender is retried after room removal', async () => {
    await startBattle(service);

    const firstView = await service.surrenderRoom('ABC23456', 'user-1');
    vi.mocked(getGameByRoomCode).mockResolvedValue(
      withPlayers({ status: 'FORFEITED', winnerId: 'user-2', finishedAt: new Date() }) as never,
    );

    const retriedView = await service.surrenderRoom('ABC23456', 'user-1');

    expect(firstView.status).toBe('FORFEITED');
    expect(retriedView.status).toBe('FORFEITED');
    expect(retriedView.winnerId).toBe('user-2');
    expect(surrenderGame).toHaveBeenCalledTimes(2);
    expect(getGameByRoomCode).toHaveBeenCalledWith('ABC23456');
  });

  it('passes no live match data when surrendering a game restored without battle state', async () => {
    vi.mocked(getGameByRoomCode).mockResolvedValue(
      withPlayers({ status: 'IN_PROGRESS', startedAt: new Date() }) as never,
    );

    const view = await service.surrenderRoom('ABC23456', 'user-1');

    expect(view.status).toBe('FORFEITED');
    expect(surrenderGame).toHaveBeenCalledWith('game-1', 'user-1', undefined);
  });

  it('tracks socket disconnection and remaining connections', async () => {
    await service.createRoom('user-1', 'socket-1');
    await service.reconnectRoom('ABC23456', 'user-1', 'socket-2');

    const first = service.disconnectSocket('socket-1');
    expect(first?.view.players[0].connected).toBe(true);

    const second = service.disconnectSocket('socket-2');
    expect(second?.view.players[0].connected).toBe(false);
    expect(service.disconnectSocket('unknown')).toBeNull();
  });

  it('pauses on disconnect and resumes with the remaining turn time', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000);
      await startBattle(service);

      await vi.advanceTimersByTimeAsync(400);
      const disconnected = service.disconnectSocket('socket-2');
      expect(disconnected?.view.players[1].connected).toBe(false);

      const paused = service.getGameState('ABC23456');
      expect(paused?.pausedUserId).toBe('user-2');
      expect(paused?.turnDeadline).toBeNull();
      expect(paused?.reconnectDeadline).toBeTypeOf('string');
      await expect(service.takeShot('ABC23456', 'user-1', { x: 0, y: 0 })).rejects.toThrow('paused');

      await vi.advanceTimersByTimeAsync(500);
      await service.reconnectRoom('ABC23456', 'user-2', 'socket-3');

      const resumed = service.getGameState('ABC23456');
      expect(resumed?.pausedUserId).toBeNull();
      expect(resumed?.reconnectDeadline).toBeNull();
      expect(resumed?.turnDeadline).not.toBeNull();

      const remaining = new Date(resumed!.turnDeadline!).getTime() - Date.now();
      expect(remaining).toBe(600);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('cancels the disconnect forfeit after a reconnect', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000);
      await startBattle(service);
      service.disconnectSocket('socket-2');
      await service.reconnectRoom('ABC23456', 'user-2', 'socket-3');

      await vi.advanceTimersByTimeAsync(5000);

      expect(surrenderGame).not.toHaveBeenCalled();
      expect(service.getGameState('ABC23456')?.pausedUserId).toBeNull();
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('closes a disconnected room after the reconnect window without a forfeit', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000);
      const roomStateListener = vi.fn();
      const roomClosedListener = vi.fn();
      service.setRoomStateListener(roomStateListener);
      service.setRoomClosedListener(roomClosedListener);
      await startBattle(service);

      service.disconnectSocket('socket-2');
      await vi.advanceTimersByTimeAsync(1000);

      expect(closeGame).toHaveBeenCalledWith('game-1');
      expect(surrenderGame).not.toHaveBeenCalled();
      expect(roomStateListener).toHaveBeenCalledWith(expect.objectContaining({ status: 'FINISHED', winnerId: null }));
      expect(roomClosedListener).toHaveBeenCalledWith({ roomCode: 'ABC23456', reason: 'Reconnect window expired' });
      expect(service.getGameState('ABC23456')).toBeNull();
      expect(service.disconnectSocket('socket-1')).toBeNull();
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('closes the room when both players disconnect before the reconnect window', async () => {
    const roomClosedListener = vi.fn();
    service.setRoomClosedListener(roomClosedListener);
    await startBattle(service);

    service.disconnectSocket('socket-2');
    service.disconnectSocket('socket-1');

    await vi.waitFor(() => {
      expect(closeGame).toHaveBeenCalledWith('game-1');
      expect(roomClosedListener).toHaveBeenCalledWith({ roomCode: 'ABC23456', reason: 'Both players disconnected' });
    });
    expect(surrenderGame).not.toHaveBeenCalled();
    expect(service.getGameState('ABC23456')).toBeNull();
  });

  it('clears the reconnect timer when the opponent surrenders', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000);
      await startBattle(service);
      service.disconnectSocket('socket-2');

      await service.surrenderRoom('ABC23456', 'user-1');
      await vi.advanceTimersByTimeAsync(5000);

      expect(surrenderGame).toHaveBeenCalledTimes(1);
      expect(surrenderGame).toHaveBeenCalledWith(
        'game-1',
        'user-1',
        expect.objectContaining({
          player1: expect.objectContaining({
            shots: 0,
            hits: 0,
            misses: 0,
            shipStats: [
              { shipSize: 1, count: 0 },
              { shipSize: 2, count: 0 },
              { shipSize: 3, count: 0 },
              { shipSize: 4, count: 0 },
            ],
            board: expect.objectContaining({ version: 1, fieldSize: 10 }),
          }),
          player2: expect.objectContaining({
            shots: 0,
            hits: 0,
            misses: 0,
            board: expect.objectContaining({ version: 1, fieldSize: 10 }),
          }),
        }),
      );
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('does not pause while the disconnected player has another connection', async () => {
    await startBattle(service);
    await service.reconnectRoom('ABC23456', 'user-2', 'socket-3');

    service.disconnectSocket('socket-2');

    const state = service.getGameState('ABC23456');
    expect(state?.pausedUserId).toBeNull();
    expect(state?.turnDeadline).not.toBeNull();
  });

  it('rejects reconnect after both players disconnect', async () => {
    await startBattle(service);
    service.disconnectSocket('socket-2');
    service.disconnectSocket('socket-1');

    await expect(service.reconnectRoom('ABC23456', 'user-2', 'socket-3')).rejects.toThrow('Room is closed');
    expect(closeGame).toHaveBeenCalledWith('game-1');
  });

  it('does not start a reconnect forfeit in a pending room', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000, 1_000);
      await service.createRoom('user-1', 'socket-1');

      service.disconnectSocket('socket-1');
      await vi.advanceTimersByTimeAsync(5000);

      expect(surrenderGame).not.toHaveBeenCalled();
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('rejects attaching one socket to two rooms', async () => {
    await service.createRoom('user-1', 'socket-1');
    vi.mocked(createGame).mockResolvedValue(createGameState({ roomCode: 'XYZ23456' }) as never);

    await expect(service.createRoom('user-1', 'socket-1')).rejects.toThrow('another room');
  });

  it('keeps concurrent rooms isolated', async () => {
    const roomB = withPlayers({
      id: 'game-2',
      roomCode: 'BBB23456',
      player1Id: 'user-3',
      player2Id: 'user-4',
      player1: { id: 'user-3', email: 'host3@example.com', displayName: 'Host3' },
      player2: { id: 'user-4', email: 'guest4@example.com', displayName: 'Guest4' },
    });

    vi.mocked(createGame)
      .mockResolvedValueOnce(createGameState() as never)
      .mockResolvedValueOnce(
        createGameState({
          id: 'game-2',
          roomCode: 'BBB23456',
          player1Id: 'user-3',
          player1: { id: 'user-3', email: 'host3@example.com', displayName: 'Host3' },
        }) as never,
      );
    vi.mocked(joinGame).mockImplementation(
      async (roomCode: string) => (roomCode === 'BBB23456' ? roomB : withPlayers()) as never,
    );
    vi.mocked(startGame).mockImplementation(
      async (gameId: string) =>
        (gameId === 'game-2'
          ? { ...roomB, status: 'IN_PROGRESS', startedAt: new Date(), expiresAt: null }
          : withPlayers({ status: 'IN_PROGRESS', startedAt: new Date() })) as never,
    );

    await startPlacementPhase(service);
    await service.submitPlacement('ABC23456', 'user-1', VALID_PAYLOAD);
    await service.submitPlacement('ABC23456', 'user-2', VALID_PAYLOAD);

    await service.createRoom('user-3', 'socket-3');
    await service.joinRoom('BBB23456', 'user-4', 'socket-4');
    await service.setReady('BBB23456', 'user-3', true);
    await service.setReady('BBB23456', 'user-4', true);
    await service.startRoom('BBB23456', 'user-3');
    await service.submitPlacement('BBB23456', 'user-3', { ...VALID_PAYLOAD, roomCode: 'BBB23456' });
    await service.submitPlacement('BBB23456', 'user-4', { ...VALID_PAYLOAD, roomCode: 'BBB23456' });

    await service.takeShot('ABC23456', 'user-1', { x: 0, y: 0 });

    expect(service.getGameState('ABC23456')?.currentTurnUserId).toBe('user-1');
    expect(service.getGameState('BBB23456')?.currentTurnUserId).toBe('user-3');

    service.disconnectSocket('socket-2');

    expect(service.getGameState('ABC23456')?.pausedUserId).toBe('user-2');
    expect(service.getGameState('BBB23456')?.pausedUserId).toBeNull();
    expect(service.getGameViews('ABC23456')?.map((event) => event.userId)).toEqual(['user-1', 'user-2']);
    expect(service.getGameViews('BBB23456')?.map((event) => event.userId)).toEqual(['user-3', 'user-4']);
  });

  it('expires a pending room lazily', async () => {
    vi.mocked(createGame).mockResolvedValue(createGameState({ expiresAt: new Date(Date.now() - 1000) }) as never);
    await service.createRoom('user-1', 'socket-1');

    await expect(service.setReady('ABC23456', 'user-1', true)).rejects.toThrow('Room has expired');
    expect(cleanupExpiredRooms).toHaveBeenCalled();
  });

  it('validates the room code', async () => {
    await expect(service.setReady('', 'user-1', true)).rejects.toThrow('Room code is required');
  });

  it('rejects a shot before the game starts', async () => {
    await service.createRoom('user-1', 'socket-1');

    await expect(service.takeShot('ABC23456', 'user-1', { x: 0, y: 0 })).rejects.toThrow('not in progress');
  });

  it('rejects a shot out of turn', async () => {
    await startBattle(service);

    await expect(service.takeShot('ABC23456', 'user-2', { x: 0, y: 0 })).rejects.toThrow('Not your turn');
  });

  it('validates shot coordinates', async () => {
    await startBattle(service);

    await expect(service.takeShot('ABC23456', 'user-1', { x: -1, y: 0 })).rejects.toThrow(
      'Coordinates must be integers from 0 to 9',
    );
    await expect(service.takeShot('ABC23456', 'user-1', { x: 0.5, y: 0 })).rejects.toThrow(
      'Coordinates must be integers from 0 to 9',
    );
    await expect(service.takeShot('ABC23456', 'user-1', { x: 10, y: 0 })).rejects.toThrow(
      'Coordinates must be integers from 0 to 9',
    );
  });

  it('applies a shot and keeps the turn after a hit', async () => {
    await startBattle(service);

    const result = await service.takeShot('ABC23456', 'user-1', { x: 0, y: 0 });

    expect(result.cell).toMatchObject({ x: 0, y: 0 });
    expect(result.cell.state).toBe('hit');
    expect(result.view.game.currentTurnUserId).toBe('user-1');
    expect(result.view.game.turnDeadline).toBeTypeOf('string');
    expect(service.getGameState('ABC23456')?.currentTurnUserId).toBe('user-1');
  });

  it('reveals own ships but hides the enemy ship layout', async () => {
    await startBattle(service);

    const player1 = service.getPlayerGameView('ABC23456', 'user-1');
    const player2 = service.getPlayerGameView('ABC23456', 'user-2');

    expect(player1).not.toBeNull();
    expect(player2).not.toBeNull();

    const ownCells1 = player1!.ownField.rows.flatMap((row) => row.cells);
    const enemyCells1 = player1!.enemyField.rows.flatMap((row) => row.cells);
    const ownCells2 = player2!.ownField.rows.flatMap((row) => row.cells);

    expect(ownCells1.some((cell) => cell.ship !== -1)).toBe(true);
    expect(enemyCells1.every((cell) => cell.ship === -1)).toBe(true);
    expect(player1!.ownField.size).toBe(10);
    expect(player1!.ownField.rows).toHaveLength(10);
    expect(player1!.enemyField.rows.every((row) => row.cells.length === 10)).toBe(true);
    expect(ownCells1.filter((cell) => cell.ship !== -1)).toHaveLength(20);

    // Both views of the same physical board agree on ship hits.
    expect(ownCells2.some((cell) => cell.ship !== -1)).toBe(true);
    expect(player2!.enemyField.rows.flatMap((row) => row.cells).every((cell) => cell.ship === -1)).toBe(true);

    expect(player1!.ownFleet.total).toBe(10);
    expect(player1!.ownFleet.remaining).toBe(10);
    expect(player1!.ownFleet.ships.map((ship) => ship.size)).toEqual([4, 3, 3, 2, 2, 2, 1, 1, 1, 1]);
    expect(player1!.ownFleet.ships.every((ship) => ship.sunk === false)).toBe(true);
    expect(player1!.ownFleet.ships.every((ship) => !('health' in ship))).toBe(true);
    expect(player1!.enemyFleet.total).toBe(10);
    expect(player1!.enemyFleet.remaining).toBe(10);
    expect(player1!.enemyFleet.ships).toHaveLength(10);
    expect(player1!.enemyFleet.ships.every((ship) => ship.sunk === false)).toBe(true);
  });

  it('shows full enemy fleet composition and marks sunk ships', async () => {
    await startBattle(service);

    const player2View = service.getPlayerGameView('ABC23456', 'user-2')!;
    const ownShips = player2View.ownFleet.ships;
    const ownFieldCells = player2View.ownField.rows.flatMap((row) => row.cells);
    const findShipCells = (shipId: number) => ownFieldCells.filter((cell) => cell.ship === shipId);
    const largeShip = ownShips.find((ship) => ship.size === 4 && findShipCells(ship.id).length === 4)!;
    const singleShip = ownShips.find((ship) => ship.size === 1 && findShipCells(ship.id).length === 1)!;
    const largeCell = findShipCells(largeShip.id)[0];
    const singleCell = findShipCells(singleShip.id)[0];

    await service.takeShot('ABC23456', 'user-1', { x: largeCell.x, y: largeCell.y });

    let hostView = service.getPlayerGameView('ABC23456', 'user-1')!;
    let guestView = service.getPlayerGameView('ABC23456', 'user-2')!;
    expect(guestView.ownFleet.remaining).toBe(10);
    expect(guestView.ownFleet.ships.find((ship) => ship.id === largeShip.id)?.sunk).toBe(false);
    expect(hostView.enemyFleet.remaining).toBe(10);
    expect(hostView.enemyFleet.ships).toHaveLength(10);
    expect(hostView.enemyFleet.ships.every((ship) => ship.sunk === false)).toBe(true);

    await service.takeShot('ABC23456', 'user-1', { x: singleCell.x, y: singleCell.y });

    hostView = service.getPlayerGameView('ABC23456', 'user-1')!;
    guestView = service.getPlayerGameView('ABC23456', 'user-2')!;
    expect(hostView.enemyFleet.total).toBe(10);
    expect(hostView.enemyFleet.remaining).toBe(9);
    expect(hostView.enemyFleet.ships).toHaveLength(10);
    expect(hostView.enemyFleet.ships.find((ship) => ship.id === singleShip.id)).toEqual({
      id: singleShip.id,
      size: 1,
      sunk: true,
    });
    expect(hostView.enemyFleet.ships.filter((ship) => ship.sunk)).toHaveLength(1);
    expect(hostView.enemyField.rows[singleCell.x].cells[singleCell.y].state).toBe('sunk');
    expect(hostView.enemyField.rows[singleCell.x].cells[singleCell.y].ship).toBe(singleShip.id);
    expect(hostView.ownFleet.remaining).toBe(10);
    expect(hostView.ownFleet.ships).toHaveLength(10);
    expect(guestView.ownFleet.remaining).toBe(9);
    expect(guestView.ownFleet.ships).toHaveLength(10);
    expect(guestView.ownFleet.ships.find((ship) => ship.id === largeShip.id)?.sunk).toBe(false);
    expect(guestView.ownFleet.ships.find((ship) => ship.id === singleShip.id)?.sunk).toBe(true);
    expect(guestView.enemyFleet.total).toBe(10);
    expect(guestView.enemyFleet.remaining).toBe(10);
    expect(guestView.enemyFleet.ships).toHaveLength(10);
    expect(guestView.enemyFleet.ships.every((ship) => ship.sunk === false)).toBe(true);
  });

  it('shows hits and misses to both players without leaking the enemy layout', async () => {
    await startBattle(service);
    const player2View = service.getPlayerGameView('ABC23456', 'user-2')!;
    const ownFieldCells = player2View.ownField.rows.flatMap((row) => row.cells);
    const targetShip = player2View.ownFleet.ships.find(
      (ship) => ship.size > 1 && ownFieldCells.some((cell) => cell.ship === ship.id),
    )!;
    const target = ownFieldCells.find((cell) => cell.ship === targetShip.id)!;

    const result = await service.takeShot('ABC23456', 'user-1', { x: target.x, y: target.y });

    expect(result.cell.state).toBe('hit');
    expect(result.view.enemyField.rows[target.x].cells[target.y].state).toBe('hit');
    expect(result.view.enemyField.rows[target.x].cells[target.y].ship).toBe(-1);
    expect(player2View.ownField.rows[target.x].cells[target.y].ship).not.toBe(-1);

    const opponentView = service.getPlayerGameView('ABC23456', 'user-2')!;
    expect(opponentView.ownField.rows[target.x].cells[target.y].state).toBe('hit');
  });

  it('hides enemy risk highlights on the own field while showing them to the shooter', async () => {
    await startBattle(service);
    const player1View = service.getPlayerGameView('ABC23456', 'user-1')!;
    const ownCells = player1View.ownField.rows.flatMap((row) => row.cells);
    const hasEmptyNeighbour = (x: number, y: number) =>
      [
        { x: x + 1, y },
        { x: x - 1, y },
        { x, y: y + 1 },
        { x, y: y - 1 },
      ].some(
        ({ x: nx, y: ny }) =>
          nx >= 0 &&
          nx < 10 &&
          ny >= 0 &&
          ny < 10 &&
          ownCells.find((cell) => cell.x === nx && cell.y === ny)?.ship === -1,
      );
    const shipCell = ownCells.find((cell) => cell.ship !== -1 && hasEmptyNeighbour(cell.x, cell.y))!;

    await service.takeShot('ABC23456', 'user-1', { x: 9, y: 9 });
    await service.takeShot('ABC23456', 'user-1', { x: 7, y: 9 });
    await service.takeShot('ABC23456', 'user-2', { x: shipCell.x, y: shipCell.y });

    const hitView = service.getPlayerGameView('ABC23456', 'user-2')!;
    const ownView = service.getPlayerGameView('ABC23456', 'user-1')!;
    expect(ownView.ownField.rows.flatMap((row) => row.cells).every((cell) => !cell.highlight)).toBe(true);
    expect(hitView.enemyField.rows.flatMap((row) => row.cells).some((cell) => cell.highlight)).toBe(true);
  });

  it('emits per-player views to the game state listener', async () => {
    const listener = vi.fn();
    service = new RoomService(60_000, 1_000);
    service.setGameStateListener(listener);

    await startBattle(service);

    expect(listener).toHaveBeenCalledTimes(1);
    const events = listener.mock.calls[0][0] as Array<{ userId: string; view: { ownField: unknown } }>;
    expect(events.map((event) => event.userId)).toEqual(['user-1', 'user-2']);
    expect(events[0].view.ownField).toBeDefined();
    expect(events[1].view.ownField).toBeDefined();
    expect(events[0].view).not.toBe(events[1].view);
  });

  it('returns null game views for an unknown or unstarted room', async () => {
    expect(service.getGameViews('ABC23456')).toBeNull();
    expect(service.getPlayerGameView('ABC23456', 'user-1')).toBeNull();

    await service.createRoom('user-1', 'socket-1');

    expect(service.getGameViews('ABC23456')).toBeNull();
    expect(service.getPlayerGameView('ABC23456', 'user-1')).toBeNull();
  });

  it('rejects targeting the same cell twice', async () => {
    await startBattle(service);
    await service.takeShot('ABC23456', 'user-1', { x: 8, y: 9 });
    await service.takeShot('ABC23456', 'user-2', { x: 0, y: 0 });

    await expect(service.takeShot('ABC23456', 'user-2', { x: 0, y: 0 })).rejects.toThrow(
      'out of bounds or has already been targeted',
    );
  });

  it('finishes the game and records the winner', async () => {
    await startBattle(service);
    let winningResult: Awaited<ReturnType<RoomService['takeShot']>> | undefined;

    const shipCells = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
      { x: 5, y: 0 },
      { x: 6, y: 0 },
      { x: 7, y: 0 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 5, y: 2 },
      { x: 6, y: 2 },
      { x: 8, y: 2 },
      { x: 9, y: 2 },
      { x: 0, y: 4 },
      { x: 0, y: 5 },
      { x: 3, y: 5 },
      { x: 6, y: 6 },
      { x: 9, y: 9 },
      { x: 3, y: 9 },
    ];

    for (const cell of shipCells) {
      const result = await service.takeShot('ABC23456', 'user-1', cell);
      if (result.view.game.winnerId) {
        winningResult = result;
        break;
      }
    }

    expect(winningResult?.view.game.winnerId).toBe('user-1');
    expect(winningResult?.view.game.currentTurnUserId).toBeNull();
    expect(finishGame).toHaveBeenCalledWith(
      'game-1',
      'user-1',
      expect.objectContaining({
        player1: expect.objectContaining({
          shots: 20,
          hits: 20,
          misses: 0,
          shipStats: [
            { shipSize: 1, count: 4 },
            { shipSize: 2, count: 3 },
            { shipSize: 3, count: 2 },
            { shipSize: 4, count: 1 },
          ],
          board: expect.objectContaining({ version: 1, fieldSize: 10 }),
        }),
        player2: expect.objectContaining({
          shots: 0,
          hits: 0,
          misses: 0,
          shipStats: [
            { shipSize: 1, count: 0 },
            { shipSize: 2, count: 0 },
            { shipSize: 3, count: 0 },
            { shipSize: 4, count: 0 },
          ],
          board: expect.objectContaining({ version: 1, fieldSize: 10 }),
        }),
      }),
    );
  });

  it('passes the turn on timeout and notifies listeners', async () => {
    vi.useFakeTimers();

    try {
      service = new RoomService(60_000, 1_000, 1_000);
      await startBattle(service);
      const listener = vi.fn();
      service.setGameStateListener(listener);

      await vi.advanceTimersByTimeAsync(1000);
      expect(service.getGameState('ABC23456')?.currentTurnUserId).toBe('user-2');
      expect(listener).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            userId: 'user-1',
            view: expect.objectContaining({
              game: expect.objectContaining({ currentTurnUserId: 'user-2' }),
            }),
          }),
          expect.objectContaining({
            userId: 'user-2',
            view: expect.objectContaining({
              game: expect.objectContaining({ currentTurnUserId: 'user-2' }),
            }),
          }),
        ]),
      );

      await vi.advanceTimersByTimeAsync(1000);
      expect(service.getGameState('ABC23456')?.currentTurnUserId).toBe('user-1');
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('starts and stops the cleanup timer idempotently', async () => {
    vi.useFakeTimers();

    try {
      service.startCleanup();
      service.startCleanup();
      await vi.advanceTimersByTimeAsync(1000);

      expect(cleanupExpiredRooms).toHaveBeenCalledTimes(1);

      service.stopCleanup();
      service.stopCleanup();
      await vi.advanceTimersByTimeAsync(2000);
      expect(cleanupExpiredRooms).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('notifies beforePendingRoomCloseListener before deleting expired PENDING rooms during periodic cleanup', async () => {
    vi.useFakeTimers();
    const listener = vi.fn(async () => {});

    try {
      vi.mocked(createGame).mockResolvedValue(createGameState({ expiresAt: new Date(Date.now() + 500) }) as never);
      service.setBeforePendingRoomCloseListener(listener);
      await service.createRoom('user-1', 'socket-1');
      service.startCleanup();

      await vi.advanceTimersByTimeAsync(300);
      expect(listener).not.toHaveBeenCalled();
      expect(hasRoomInStore(service, 'ABC23456')).toBe(true);

      await vi.advanceTimersByTimeAsync(700);
      await flushPromises();
      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith('ABC23456');
      expect(cleanupExpiredRooms).toHaveBeenCalledTimes(1);
      expect(listener.mock.invocationCallOrder[0]!).toBeLessThan(
        vi.mocked(cleanupExpiredRooms).mock.invocationCallOrder[0]!,
      );
      expect(hasRoomInStore(service, 'ABC23456')).toBe(false);
    } finally {
      service.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('does not call beforePendingRoomCloseListener on cleanup for unexpired or IN_PROGRESS rooms', async () => {
    vi.useFakeTimers();
    const listener = vi.fn(async () => {});
    const battleService = new RoomService(60_000, 1_000);
    battleService.setBeforePendingRoomCloseListener(listener);

    try {
      service.setBeforePendingRoomCloseListener(listener);
      await service.createRoom('user-1', 'socket-1');

      vi.mocked(createGame).mockResolvedValue(
        withPlayers({ status: 'IN_PROGRESS', expiresAt: new Date(Date.now() - 10_000) }) as never,
      );
      await battleService.createRoom('user-1', 'socket-1');

      service.startCleanup();
      battleService.startCleanup();
      await vi.advanceTimersByTimeAsync(2_000);

      // Two services each ticked twice on their 1000ms cleanup intervals.
      expect(cleanupExpiredRooms).toHaveBeenCalledTimes(4);
      expect(listener).not.toHaveBeenCalled();
      expect(hasRoomInStore(service, 'ABC23456')).toBe(true);
      expect(hasRoomInStore(battleService, 'ABC23456')).toBe(true);
    } finally {
      service.stopCleanup();
      battleService.stopCleanup();
      vi.useRealTimers();
    }
  });

  it('notifies beforePendingRoomCloseListener on lazy getActiveMeta expiry for cached and DB-restored rooms', async () => {
    const listener = vi.fn(async () => {});
    service.setBeforePendingRoomCloseListener(listener);
    vi.mocked(createGame).mockResolvedValue(createGameState({ expiresAt: new Date(Date.now() - 1_000) }) as never);
    await service.createRoom('user-1', 'socket-1');

    await expect(service.setReady('ABC23456', 'user-1', true)).rejects.toMatchObject({
      statusCode: 410,
      message: 'Room has expired',
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith('ABC23456');
    expect(listener.mock.invocationCallOrder[0]!).toBeLessThan(
      vi.mocked(cleanupExpiredRooms).mock.invocationCallOrder[0]!,
    );
    expect(cleanupExpiredRooms).toHaveBeenCalledTimes(1);
    expect(hasRoomInStore(service, 'ABC23456')).toBe(false);

    // Room absent from in-memory store is restored from DB and still goes through lazy expiry hook.
    const restoredService = new RoomService(60_000, 1_000);
    const restoredListener = vi.fn(async () => {});
    restoredService.setBeforePendingRoomCloseListener(restoredListener);
    vi.mocked(getGameByRoomCode).mockResolvedValue(
      createGameState({ expiresAt: new Date(Date.now() - 1_000) }) as never,
    );
    vi.mocked(cleanupExpiredRooms).mockClear();

    await expect(restoredService.takeShot('ABC23456', 'user-1', { x: 0, y: 0 })).rejects.toMatchObject({
      statusCode: 410,
    });
    expect(getGameByRoomCode).toHaveBeenCalledWith('ABC23456');
    expect(restoredListener).toHaveBeenCalledTimes(1);
    expect(restoredListener).toHaveBeenCalledWith('ABC23456');
    expect(cleanupExpiredRooms).toHaveBeenCalledTimes(1);
    expect(hasRoomInStore(restoredService, 'ABC23456')).toBe(false);
  });

  it('still cleans up and throws Room has expired on lazy expiry when close listener rejects', async () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const listener = vi.fn(async () => {
      throw new Error('invite cancel store unavailable');
    });
    service.setBeforePendingRoomCloseListener(listener);
    vi.mocked(createGame).mockResolvedValue(createGameState({ expiresAt: new Date(Date.now() - 1_000) }) as never);
    await service.createRoom('user-1', 'socket-1');

    await expect(service.setReady('ABC23456', 'user-1', true)).rejects.toMatchObject({
      statusCode: 410,
      message: 'Room has expired',
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(cleanupExpiredRooms).toHaveBeenCalledTimes(1);
    expect(hasRoomInStore(service, 'ABC23456')).toBe(false);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to cancel battle invites before closing pending room',
      expect.objectContaining({ roomCode: 'ABC23456', error: 'invite cancel store unavailable' }),
    );
  });
});
