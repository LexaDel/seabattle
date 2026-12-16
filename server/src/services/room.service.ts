import type { Coordinate, PlayerInfo, RandomFn } from '@seabattle/game-core';

import {
  checkCoordinate,
  createField,
  createShips,
  fillRandom,
  highlightRiskCells,
  listOfShip,
  ply,
  random,
  SIZE_FIELD,
} from '@seabattle/game-core';

import { logger } from '../logger.js';
import { ApiError } from '../utils/ApiError.js';
import {
  cleanupExpiredRooms,
  createGame,
  finishGame,
  getGameByRoomCode,
  joinGame,
  leavePendingGame,
  startGame,
  surrenderGame,
  type GameWithPlayers,
} from './game.service.js';

export const ROOM_TTL_MS = 15 * 60 * 1000;
export const ROOM_CLEANUP_INTERVAL_MS = 60 * 1000;
export const TURN_TIMEOUT_MS = 30 * 1000;

export interface GamePlayerView {
  id: string;
  kills: number;
  misses: number;
}

export interface GameStateView {
  roomCode: string;
  currentTurnUserId: string | null;
  turnDeadline: string | null;
  winnerId: string | null;
  message: string;
  players: GamePlayerView[];
}

export interface ShotResult {
  cell: {
    x: number;
    y: number;
    state: string;
  };
  message: string;
  game: GameStateView;
}

export interface BattleState {
  players: Map<string, PlayerInfo>;
  currentTurnUserId: string | null;
  turnDeadline: number | null;
  winnerId: string | null;
  message: string;
}

export type GameStateListener = (view: GameStateView) => void;

export interface RoomPlayerView {
  id: string;
  displayName: string;
  ready: boolean;
  connected: boolean;
}

export interface RoomView {
  roomCode: string;
  status: GameWithPlayers['status'];
  players: RoomPlayerView[];
  winnerId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  expiresAt: string | null;
  game: GameStateView | null;
}

export type LeaveRoomResult = { closed: false; view: RoomView } | { closed: true; roomCode: string };

interface RoomMeta {
  game: GameWithPlayers;
  ready: Map<string, boolean>;
  connections: Map<string, Set<string>>;
  battle?: BattleState;
  turnTimer?: NodeJS.Timeout;
}

interface SocketMembership {
  roomCode: string;
  userId: string;
}

export class RoomService {
  private readonly rooms = new Map<string, RoomMeta>();
  private readonly socketMemberships = new Map<string, SocketMembership>();
  private cleanupTimer?: NodeJS.Timeout;
  private gameStateListener?: GameStateListener;

  constructor(
    private readonly ttlMs = ROOM_TTL_MS,
    private readonly cleanupIntervalMs = ROOM_CLEANUP_INTERVAL_MS,
    private readonly turnTimeoutMs = TURN_TIMEOUT_MS,
    private readonly rng: RandomFn = random,
  ) {}

  setGameStateListener(listener: GameStateListener): void {
    this.gameStateListener = listener;
  }

  async createRoom(userId: string, socketId: string): Promise<RoomView> {
    const game = await createGame({
      player1Id: userId,
      expiresAt: new Date(Date.now() + this.ttlMs),
    });
    const meta = this.createMeta(game);
    this.rooms.set(game.roomCode, meta);
    this.attach(meta, userId, socketId);
    return this.toView(meta);
  }

  async joinRoom(roomCode: string, userId: string, socketId: string): Promise<RoomView> {
    const game = await joinGame(this.normalizeRoomCode(roomCode), userId);
    const meta = await this.getActiveMeta(game.roomCode);
    meta.game = game;
    this.attach(meta, userId, socketId);
    return this.toView(meta);
  }

  async setReady(roomCode: string, userId: string, ready: boolean): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);

    if (meta.game.status !== 'PENDING') {
      throw new ApiError('Game has already started', 409);
    }

    this.assertParticipant(meta.game, userId);
    meta.ready.set(userId, ready);
    return this.toView(meta);
  }

  async startRoom(roomCode: string, userId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    const { game } = meta;

    if (game.player1Id !== userId) {
      throw new ApiError('Only the room host can start the game', 403);
    }

    if (game.status !== 'PENDING') {
      throw new ApiError('Game has already started', 409);
    }

    if (game.player2Id === null) {
      throw new ApiError('Game needs two players', 400);
    }

    if (!this.areAllPlayersReady(game)) {
      throw new ApiError('Both players must be ready', 400);
    }

    meta.game = await startGame(game.id);
    meta.battle = this.createBattle(meta.game);
    this.scheduleTurn(meta);
    return this.toView(meta);
  }

  async takeShot(roomCode: string, userId: string, coordinate: Coordinate): Promise<ShotResult> {
    const meta = await this.getActiveMeta(roomCode);

    if (meta.game.status !== 'IN_PROGRESS' || !meta.battle) {
      throw new ApiError('Game is not in progress', 409);
    }

    this.assertParticipant(meta.game, userId);
    const battle = meta.battle;

    if (battle.currentTurnUserId !== userId) {
      throw new ApiError('Not your turn', 403);
    }

    this.assertCoordinate(coordinate);
    const shooter = battle.players.get(userId);

    if (!shooter) {
      throw new ApiError('Player state is not initialized', 500);
    }

    if (!checkCoordinate(shooter.field, coordinate)) {
      throw new ApiError('Cell is out of bounds or has already been targeted', 400);
    }

    const cell = shooter.field[coordinate.x].cells[coordinate.y];
    const result = ply(cell, shooter, battle.currentTurnUserId);
    highlightRiskCells(shooter.field, cell);
    battle.message = result.message;

    if (result.winner) {
      this.clearTurnTimer(meta);
      battle.winnerId = result.winner;
      battle.currentTurnUserId = null;
      battle.turnDeadline = null;
      meta.game = await finishGame(meta.game.id, result.winner);
    } else {
      battle.currentTurnUserId = this.getOpponentId(meta.game, userId);
      this.scheduleTurn(meta);
    }

    return {
      cell: { x: coordinate.x, y: coordinate.y, state: cell.state },
      message: result.message,
      game: this.toGameStateView(meta) as GameStateView,
    };
  }

  getGameState(roomCode: string): GameStateView | null {
    const meta = this.rooms.get(this.normalizeRoomCode(roomCode));
    return meta ? this.toGameStateView(meta) : null;
  }

  async leaveRoom(roomCode: string, userId: string, socketId: string): Promise<LeaveRoomResult> {
    const meta = await this.getActiveMeta(roomCode);
    this.assertParticipant(meta.game, userId);

    const updatedGame = await leavePendingGame(meta.game.id, userId);
    this.detach(socketId);

    if (updatedGame === null) {
      const { roomCode: closedRoomCode } = meta.game;
      this.removeRoom(closedRoomCode);
      return { closed: true, roomCode: closedRoomCode };
    }

    meta.game = updatedGame;
    meta.ready.delete(userId);
    return { closed: false, view: this.toView(meta) };
  }

  async reconnectRoom(roomCode: string, userId: string, socketId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    this.assertParticipant(meta.game, userId);

    if (meta.game.status === 'FINISHED' || meta.game.status === 'FORFEITED') {
      throw new ApiError('Room is closed', 409);
    }

    this.attach(meta, userId, socketId);
    return this.toView(meta);
  }

  async surrenderRoom(roomCode: string, userId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    this.assertParticipant(meta.game, userId);
    this.clearTurnTimer(meta);
    meta.game = await surrenderGame(meta.game.id, userId);

    if (meta.battle) {
      meta.battle.winnerId = meta.game.winnerId;
      meta.battle.currentTurnUserId = null;
      meta.battle.turnDeadline = null;
    }

    const view = this.toView(meta);
    this.removeRoom(meta.game.roomCode);
    return view;
  }

  disconnectSocket(socketId: string): { roomCode: string; view: RoomView } | null {
    const membership = this.socketMemberships.get(socketId);

    if (!membership) {
      return null;
    }

    this.socketMemberships.delete(socketId);
    const meta = this.rooms.get(membership.roomCode);

    if (!meta) {
      return null;
    }

    const connections = meta.connections.get(membership.userId);
    connections?.delete(socketId);

    if (connections?.size === 0) {
      meta.connections.delete(membership.userId);
    }

    return { roomCode: membership.roomCode, view: this.toView(meta) };
  }

  startCleanup(): void {
    if (this.cleanupTimer) {
      return;
    }

    this.cleanupTimer = setInterval(() => {
      void this.cleanup().catch((error: unknown) => {
        logger.error('Failed to clean up expired rooms', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }, this.cleanupIntervalMs);
    this.cleanupTimer.unref();
  }

  stopCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }

    for (const meta of this.rooms.values()) {
      this.clearTurnTimer(meta);
    }
  }

  private async cleanup(): Promise<void> {
    const now = new Date();
    await cleanupExpiredRooms(now);

    for (const [roomCode, meta] of this.rooms) {
      if (meta.game.status === 'PENDING' && meta.game.expiresAt && meta.game.expiresAt <= now) {
        this.removeRoom(roomCode);
      }
    }
  }

  private async getActiveMeta(roomCode: string): Promise<RoomMeta> {
    const normalizedCode = this.normalizeRoomCode(roomCode);
    let meta = this.rooms.get(normalizedCode);

    if (!meta) {
      const game = await getGameByRoomCode(normalizedCode);
      meta = this.createMeta(game);
      this.rooms.set(normalizedCode, meta);
    }

    if (meta.game.status === 'PENDING' && meta.game.expiresAt && meta.game.expiresAt.getTime() <= Date.now()) {
      await cleanupExpiredRooms(new Date());
      this.removeRoom(normalizedCode);
      throw new ApiError('Room has expired', 410);
    }

    return meta;
  }

  private createMeta(game: GameWithPlayers): RoomMeta {
    const ready = new Map<string, boolean>();
    ready.set(game.player1Id, false);

    if (game.player2Id) {
      ready.set(game.player2Id, false);
    }

    return {
      game,
      ready,
      connections: new Map<string, Set<string>>(),
    };
  }

  private attach(meta: RoomMeta, userId: string, socketId: string): void {
    this.assertParticipant(meta.game, userId);
    const roomCode = meta.game.roomCode;
    const previousMembership = this.socketMemberships.get(socketId);

    if (previousMembership && previousMembership.roomCode !== roomCode) {
      throw new ApiError('Socket is already connected to another room', 409);
    }

    const connections = meta.connections.get(userId) ?? new Set<string>();
    connections.add(socketId);
    meta.connections.set(userId, connections);
    this.socketMemberships.set(socketId, { roomCode, userId });
  }

  private detach(socketId: string): void {
    const membership = this.socketMemberships.get(socketId);

    if (!membership) {
      return;
    }

    this.socketMemberships.delete(socketId);
    const meta = this.rooms.get(membership.roomCode);
    const connections = meta?.connections.get(membership.userId);
    connections?.delete(socketId);

    if (connections?.size === 0) {
      meta?.connections.delete(membership.userId);
    }
  }

  private removeRoom(roomCode: string): void {
    const meta = this.rooms.get(roomCode);

    if (meta) {
      this.clearTurnTimer(meta);
    }

    this.rooms.delete(roomCode);

    for (const [socketId, membership] of this.socketMemberships) {
      if (membership.roomCode === roomCode) {
        this.socketMemberships.delete(socketId);
      }
    }
  }

  private createBattle(game: GameWithPlayers): BattleState {
    if (!game.player2Id) {
      throw new ApiError('Game needs two players', 400);
    }

    const field1 = createField(SIZE_FIELD);
    const field2 = createField(SIZE_FIELD);
    const ships1 = createShips(listOfShip);
    const ships2 = createShips(listOfShip);

    fillRandom(field1, ships1, this.rng);
    fillRandom(field2, ships2, this.rng);

    const players = new Map<string, PlayerInfo>();
    players.set(game.player1Id, {
      name: game.player1Id,
      field: field2,
      history: { steps: [] },
      ships: ships2,
      isPC: false,
      kills: 0,
      misses: 0,
    });
    players.set(game.player2Id, {
      name: game.player2Id,
      field: field1,
      history: { steps: [] },
      ships: ships1,
      isPC: false,
      kills: 0,
      misses: 0,
    });

    return {
      players,
      currentTurnUserId: game.player1Id,
      turnDeadline: null,
      winnerId: null,
      message: `Ходит ${game.player1.displayName}`,
    };
  }

  private scheduleTurn(meta: RoomMeta): void {
    const { battle } = meta;

    if (!battle?.currentTurnUserId || meta.game.status !== 'IN_PROGRESS') {
      return;
    }

    this.clearTurnTimer(meta);
    const expectedTurn = battle.currentTurnUserId;
    const deadline = Date.now() + this.turnTimeoutMs;
    battle.turnDeadline = deadline;
    meta.turnTimer = setTimeout(() => {
      this.expireTurn(meta, expectedTurn, deadline);
    }, this.turnTimeoutMs);
    meta.turnTimer.unref();
  }

  private expireTurn(meta: RoomMeta, expectedTurn: string, expectedDeadline: number): void {
    const { battle } = meta;

    if (
      !battle ||
      meta.game.status !== 'IN_PROGRESS' ||
      battle.currentTurnUserId !== expectedTurn ||
      battle.turnDeadline !== expectedDeadline
    ) {
      return;
    }

    battle.currentTurnUserId = this.getOpponentId(meta.game, expectedTurn);
    const nextPlayerName =
      battle.currentTurnUserId === meta.game.player1Id ? meta.game.player1.displayName : meta.game.player2?.displayName;
    battle.message = `Время хода истекло. Ходит ${nextPlayerName ?? 'соперник'}`;
    this.scheduleTurn(meta);

    if (this.gameStateListener) {
      this.gameStateListener(this.toGameStateView(meta) as GameStateView);
    }
  }

  private clearTurnTimer(meta: RoomMeta): void {
    if (meta.turnTimer) {
      clearTimeout(meta.turnTimer);
      meta.turnTimer = undefined;
    }
  }

  private getOpponentId(game: GameWithPlayers, userId: string): string {
    if (!game.player2Id) {
      throw new ApiError('Game needs two players', 400);
    }

    return game.player1Id === userId ? game.player2Id : game.player1Id;
  }

  private assertCoordinate(coordinate: Coordinate): void {
    if (
      !Number.isInteger(coordinate.x) ||
      !Number.isInteger(coordinate.y) ||
      coordinate.x < 0 ||
      coordinate.y < 0 ||
      coordinate.x >= SIZE_FIELD ||
      coordinate.y >= SIZE_FIELD
    ) {
      throw new ApiError('Coordinates must be integers from 0 to 9', 400);
    }
  }

  private toGameStateView(meta: RoomMeta): GameStateView | null {
    const { battle } = meta;

    if (!battle) {
      return null;
    }

    return {
      roomCode: meta.game.roomCode,
      currentTurnUserId: battle.currentTurnUserId,
      turnDeadline: battle.turnDeadline === null ? null : new Date(battle.turnDeadline).toISOString(),
      winnerId: battle.winnerId,
      message: battle.message,
      players: Array.from(battle.players, ([id, player]) => ({
        id,
        kills: player.kills,
        misses: player.misses,
      })),
    };
  }

  private areAllPlayersReady(game: GameWithPlayers): boolean {
    if (!this.rooms.get(game.roomCode)?.ready.get(game.player1Id)) {
      return false;
    }

    return game.player2Id !== null && this.rooms.get(game.roomCode)?.ready.get(game.player2Id) === true;
  }

  private assertParticipant(game: GameWithPlayers, userId: string): void {
    if (game.player1Id !== userId && game.player2Id !== userId) {
      throw new ApiError('Player is not a participant of this room', 403);
    }
  }

  private normalizeRoomCode(roomCode: string): string {
    if (typeof roomCode !== 'string' || roomCode.trim().length === 0) {
      throw new ApiError('Room code is required', 400);
    }

    return roomCode.trim().toUpperCase();
  }

  private toView(meta: RoomMeta): RoomView {
    const { game } = meta;
    const players: RoomPlayerView[] = [this.toPlayerView(meta, game.player1.id, game.player1.displayName)];

    if (game.player2) {
      players.push(this.toPlayerView(meta, game.player2.id, game.player2.displayName));
    }

    return {
      roomCode: game.roomCode,
      status: game.status,
      players,
      winnerId: game.winnerId,
      startedAt: game.startedAt?.toISOString() ?? null,
      finishedAt: game.finishedAt?.toISOString() ?? null,
      expiresAt: game.expiresAt?.toISOString() ?? null,
      game: this.toGameStateView(meta),
    };
  }

  private toPlayerView(meta: RoomMeta, id: string, displayName: string): RoomPlayerView {
    return {
      id,
      displayName,
      ready: meta.ready.get(id) ?? false,
      connected: (meta.connections.get(id)?.size ?? 0) > 0,
    };
  }
}
