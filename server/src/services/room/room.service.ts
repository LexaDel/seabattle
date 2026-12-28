import type { Coordinate, PreparedPlacement, RandomFn } from '@seabattle/game-core';
import type {
  GameStateEvent,
  GameStateView,
  LeaveRoomResult,
  PlacementPayload,
  PlayerGameView,
  RoomView,
  ShotResult,
} from '@seabattle/game-protocol';

import { createField, createShips, fillRandom, listOfShip, random, SIZE_FIELD } from '@seabattle/game-core';

import type { GameStateListener, RoomClosedListener, RoomStateListener } from './room.model.js';

import { logger } from '../../logger.js';
import { ApiError } from '../../utils/ApiError.js';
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
import {
  advanceTurnAfterTimeout,
  applyShot,
  createBattle,
  markForfeit,
  pauseBattle,
  resumeBattle,
} from './room.battle.js';
import {
  PLACEMENT_TIMEOUT_MS,
  RECONNECT_TIMEOUT_MS,
  ROOM_CLEANUP_INTERVAL_MS,
  ROOM_TTL_MS,
  TURN_TIMEOUT_MS,
} from './room.constants.js';
import { buildLiveMatchData } from './room.liveMatch.js';
import { assertParticipant, createRoomMeta, getOpponentId, normalizeRoomCode, type RoomMeta } from './room.model.js';
import { toPreparedPlacement } from './room.placement.js';
import { RoomStore } from './room.store.js';
import { buildGameStateEvents, buildPlayerGameView, toGameStateView, toRoomView } from './room.view.js';

export class RoomService {
  private readonly store = new RoomStore();
  private cleanupTimer?: NodeJS.Timeout;
  private gameStateListener?: GameStateListener;
  private roomStateListener?: RoomStateListener;
  private roomClosedListener?: RoomClosedListener;
  private beforePendingRoomCloseListener?: (roomCode: string) => Promise<void>;

  constructor(
    private readonly ttlMs = ROOM_TTL_MS,
    private readonly cleanupIntervalMs = ROOM_CLEANUP_INTERVAL_MS,
    private readonly turnTimeoutMs = TURN_TIMEOUT_MS,
    private readonly reconnectTimeoutMs = RECONNECT_TIMEOUT_MS,
    readonly placementTimeoutMs = PLACEMENT_TIMEOUT_MS,
    readonly rng: RandomFn = random,
  ) {}

  setGameStateListener(listener: GameStateListener): void {
    this.gameStateListener = listener;
  }

  setRoomStateListener(listener: RoomStateListener): void {
    this.roomStateListener = listener;
  }

  setRoomClosedListener(listener: RoomClosedListener): void {
    this.roomClosedListener = listener;
  }

  // Hook invoked before a PENDING room is deleted so related pending invites can be cancelled and announced.
  setBeforePendingRoomCloseListener(listener: (roomCode: string) => Promise<void>): void {
    this.beforePendingRoomCloseListener = listener;
  }

  private async notifyBeforePendingRoomClose(roomCode: string): Promise<void> {
    if (!this.beforePendingRoomCloseListener) {
      return;
    }

    try {
      await this.beforePendingRoomCloseListener(roomCode);
    } catch (error) {
      logger.error('Failed to cancel battle invites before closing pending room', {
        roomCode,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async createRoom(userId: string, socketId: string): Promise<RoomView> {
    const game = await createGame({
      player1Id: userId,
      expiresAt: new Date(Date.now() + this.ttlMs),
    });
    const meta = createRoomMeta(game);
    this.store.set(game.roomCode, meta);
    this.store.attach(meta, userId, socketId);
    return toRoomView(meta);
  }

  async joinRoom(roomCode: string, userId: string, socketId: string): Promise<RoomView> {
    const game = await joinGame(normalizeRoomCode(roomCode), userId);
    const meta = await this.getActiveMeta(game.roomCode);
    meta.game = game;
    this.store.attach(meta, userId, socketId);
    return toRoomView(meta);
  }

  async setReady(roomCode: string, userId: string, ready: boolean): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);

    if (meta.game.status !== 'PENDING' || meta.placement) {
      throw new ApiError('Game has already started', 409);
    }

    assertParticipant(meta.game, userId);
    meta.ready.set(userId, ready);
    return toRoomView(meta);
  }

  async startRoom(roomCode: string, userId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    const { game } = meta;

    if (game.player1Id !== userId) {
      throw new ApiError('Only the room host can start the game', 403);
    }

    if (game.status !== 'PENDING' || meta.placement) {
      throw new ApiError('Game has already started', 409);
    }

    if (game.player2Id === null) {
      throw new ApiError('Game needs two players', 400);
    }

    if (!this.areAllPlayersReady(meta)) {
      throw new ApiError('Both players must be ready', 400);
    }

    meta.placement = {
      deadline: Date.now() + this.placementTimeoutMs,
      placements: new Map(),
      finishing: false,
    };
    this.schedulePlacementTimer(meta);
    return toRoomView(meta);
  }

  async submitPlacement(roomCode: string, userId: string, payload: PlacementPayload): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    assertParticipant(meta.game, userId);

    if (meta.game.status !== 'PENDING' || !meta.placement || meta.placement.finishing) {
      throw new ApiError('Placement phase is not active', 409);
    }

    if (meta.placement.placements.has(userId)) {
      throw new ApiError('Placement has already been submitted', 409);
    }

    meta.placement.placements.set(userId, toPreparedPlacement(payload));
    await this.startBattleIfPlacementsReady(meta);
    return toRoomView(meta);
  }

  private async startBattleIfPlacementsReady(meta: RoomMeta): Promise<void> {
    const placement = meta.placement;

    if (!placement || !meta.game.player2Id) {
      return;
    }

    const player1Placement = placement.placements.get(meta.game.player1Id);
    const player2Placement = placement.placements.get(meta.game.player2Id);

    if (!player1Placement || !player2Placement) {
      return;
    }

    await this.startBattleFromPlacements(meta, placement, placement.deadline, player1Placement, player2Placement);
  }

  private async startBattleFromPlacements(
    meta: RoomMeta,
    placement: NonNullable<RoomMeta['placement']>,
    expectedDeadline: number,
    player1Placement: PreparedPlacement,
    player2Placement: PreparedPlacement,
  ): Promise<void> {
    if (
      meta.placement !== placement ||
      placement.deadline !== expectedDeadline ||
      placement.finishing ||
      meta.game.status !== 'PENDING'
    ) {
      return;
    }

    placement.finishing = true;
    this.clearPlacementTimer(meta);
    meta.game = await startGame(meta.game.id);
    meta.battle = createBattle(meta.game, player1Placement, player2Placement);
    meta.placement = undefined;
    this.scheduleTurn(meta);
    this.emitGameState(meta);
  }

  private schedulePlacementTimer(meta: RoomMeta): void {
    this.clearPlacementTimer(meta);

    const placement = meta.placement;

    if (!placement) {
      return;
    }

    const expectedDeadline = placement.deadline;
    const timer: NodeJS.Timeout = setTimeout(
      () => {
        if (meta.placementTimer === timer) {
          meta.placementTimer = undefined;
        }

        void this.expirePlacement(meta, placement, expectedDeadline).catch((error: unknown) => {
          logger.error('Failed to finish placement phase by timeout', {
            error: error instanceof Error ? error.message : String(error),
          });
        });
      },
      Math.max(0, expectedDeadline - Date.now()),
    );
    meta.placementTimer = timer;
    timer.unref();
  }

  private async expirePlacement(
    meta: RoomMeta,
    expectedPlacement: NonNullable<RoomMeta['placement']>,
    expectedDeadline: number,
  ): Promise<void> {
    if (
      meta.placement !== expectedPlacement ||
      expectedPlacement.deadline !== expectedDeadline ||
      expectedPlacement.finishing ||
      meta.game.status !== 'PENDING' ||
      !meta.game.player2Id
    ) {
      return;
    }

    const placements = new Map(expectedPlacement.placements);

    for (const userId of [meta.game.player1Id, meta.game.player2Id]) {
      if (!placements.has(userId)) {
        const field = createField(SIZE_FIELD);
        const ships = createShips(listOfShip);
        fillRandom(field, ships, this.rng);
        placements.set(userId, { field, ships });
      }
    }

    const player1Placement = placements.get(meta.game.player1Id);
    const player2Placement = placements.get(meta.game.player2Id);

    if (!player1Placement || !player2Placement) {
      return;
    }

    await this.startBattleFromPlacements(meta, expectedPlacement, expectedDeadline, player1Placement, player2Placement);
  }

  private clearPlacementTimer(meta: RoomMeta): void {
    if (meta.placementTimer) {
      clearTimeout(meta.placementTimer);
      meta.placementTimer = undefined;
    }
  }

  async takeShot(roomCode: string, userId: string, coordinate: Coordinate): Promise<ShotResult> {
    const meta = await this.getActiveMeta(roomCode);
    const outcome = applyShot(meta, userId, coordinate);

    if (outcome.winnerId) {
      this.clearTurnTimer(meta);
      meta.game = await finishGame(meta.game.id, outcome.winnerId, buildLiveMatchData(meta));
    } else {
      this.scheduleTurn(meta);
    }

    this.emitGameState(meta);

    return {
      cell: outcome.cell,
      message: outcome.message,
      view: buildPlayerGameView(meta, userId),
    };
  }

  getGameState(roomCode: string): GameStateView | null {
    const meta = this.store.get(normalizeRoomCode(roomCode));
    return meta ? toGameStateView(meta) : null;
  }

  getPlayerGameView(roomCode: string, userId: string): PlayerGameView | null {
    const meta = this.store.get(normalizeRoomCode(roomCode));

    if (!meta || !meta.battle) {
      return null;
    }

    assertParticipant(meta.game, userId);
    return buildPlayerGameView(meta, userId);
  }

  getGameViews(roomCode: string): GameStateEvent[] | null {
    const meta = this.store.get(normalizeRoomCode(roomCode));

    if (!meta || !meta.battle) {
      return null;
    }

    return buildGameStateEvents(meta);
  }

  async leaveRoom(roomCode: string, userId: string, socketId: string): Promise<LeaveRoomResult> {
    const meta = await this.getActiveMeta(roomCode);
    assertParticipant(meta.game, userId);

    if (meta.game.status === 'PENDING' && meta.game.player1Id === userId) {
      await this.notifyBeforePendingRoomClose(meta.game.roomCode);
    }

    const updatedGame = await leavePendingGame(meta.game.id, userId);
    this.store.detach(socketId);

    if (updatedGame === null) {
      const { roomCode: closedRoomCode } = meta.game;
      this.removeRoom(closedRoomCode);
      return { closed: true, roomCode: closedRoomCode };
    }

    meta.game = updatedGame;
    meta.ready.delete(userId);
    this.clearPlacementTimer(meta);
    meta.placement = undefined;
    return { closed: false, view: toRoomView(meta) };
  }

  async reconnectRoom(roomCode: string, userId: string, socketId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    assertParticipant(meta.game, userId);

    if (meta.game.status === 'FINISHED' || meta.game.status === 'FORFEITED') {
      throw new ApiError('Room is closed', 409);
    }

    this.store.attach(meta, userId, socketId);
    this.resumeAfterReconnect(meta, userId);
    this.emitGameState(meta);
    return toRoomView(meta);
  }

  async surrenderRoom(roomCode: string, userId: string): Promise<RoomView> {
    const meta = await this.getActiveMeta(roomCode);
    assertParticipant(meta.game, userId);
    this.clearTurnTimer(meta);
    this.clearDisconnectPause(meta);
    meta.game = await surrenderGame(meta.game.id, userId, buildLiveMatchData(meta));
    markForfeit(meta);

    const view = toRoomView(meta);
    this.emitGameState(meta);
    this.removeRoom(meta.game.roomCode);
    return view;
  }

  disconnectSocket(socketId: string): { roomCode: string; view: RoomView } | null {
    const result = this.store.disconnect(socketId);

    if (!result) {
      return null;
    }

    this.pauseIfNeeded(result.meta, result.userId);
    this.emitGameState(result.meta);
    return { roomCode: result.roomCode, view: toRoomView(result.meta) };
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

    for (const meta of this.store.values()) {
      this.clearTurnTimer(meta);
      this.clearDisconnectPause(meta);
      this.clearPlacementTimer(meta);
    }
  }

  private async cleanup(): Promise<void> {
    const now = new Date();

    const expiringRoomCodes: string[] = [];
    for (const [roomCode, meta] of this.store.entries()) {
      if (meta.game.status === 'PENDING' && meta.game.expiresAt && meta.game.expiresAt <= now) {
        expiringRoomCodes.push(roomCode);
      }
    }
    for (const roomCode of expiringRoomCodes) {
      await this.notifyBeforePendingRoomClose(roomCode);
    }

    await cleanupExpiredRooms(now);

    for (const [roomCode, meta] of this.store.entries()) {
      if (meta.game.status === 'PENDING' && meta.game.expiresAt && meta.game.expiresAt <= now) {
        this.removeRoom(roomCode);
      }
    }
  }

  private async getActiveMeta(roomCode: string): Promise<RoomMeta> {
    const normalizedCode = normalizeRoomCode(roomCode);
    let meta = this.store.get(normalizedCode);

    if (!meta) {
      const game = await getGameByRoomCode(normalizedCode);
      meta = createRoomMeta(game);
      this.store.set(normalizedCode, meta);
    }

    if (meta.game.status === 'PENDING' && meta.game.expiresAt && meta.game.expiresAt.getTime() <= Date.now()) {
      await this.notifyBeforePendingRoomClose(normalizedCode);
      await cleanupExpiredRooms(new Date());
      this.removeRoom(normalizedCode);
      throw new ApiError('Room has expired', 410);
    }

    return meta;
  }

  private removeRoom(roomCode: string): void {
    const meta = this.store.get(roomCode);

    if (meta) {
      this.clearTurnTimer(meta);
      this.clearDisconnectPause(meta);
      this.clearPlacementTimer(meta);
    }

    this.store.remove(roomCode);
  }

  private scheduleTurn(meta: RoomMeta, timeoutMs = this.turnTimeoutMs): void {
    const { battle } = meta;

    if (!battle?.currentTurnUserId || meta.game.status !== 'IN_PROGRESS') {
      return;
    }

    this.clearTurnTimer(meta);
    const expectedTurn = battle.currentTurnUserId;
    const deadline = Date.now() + timeoutMs;
    battle.turnDeadline = deadline;
    meta.turnTimer = setTimeout(() => {
      this.expireTurn(meta, expectedTurn, deadline);
    }, timeoutMs);
    meta.turnTimer.unref();
  }

  private expireTurn(meta: RoomMeta, expectedTurn: string, expectedDeadline: number): void {
    if (!advanceTurnAfterTimeout(meta, expectedTurn, expectedDeadline)) {
      return;
    }

    this.scheduleTurn(meta);
    this.emitGameState(meta);
  }

  private emitGameState(meta: RoomMeta): void {
    const events = buildGameStateEvents(meta);

    if (events.length > 0) {
      this.gameStateListener?.(events);
    }
  }

  private clearTurnTimer(meta: RoomMeta): void {
    if (meta.turnTimer) {
      clearTimeout(meta.turnTimer);
      meta.turnTimer = undefined;
    }
  }

  private pauseIfNeeded(meta: RoomMeta, userId: string): void {
    if (meta.game.status !== 'IN_PROGRESS' || !meta.battle) {
      return;
    }

    if ((meta.connections.get(userId)?.size ?? 0) > 0) {
      return;
    }

    if (meta.pause) {
      if (meta.pause.userId !== userId) {
        void this.closeDisconnectedRoom(meta, 'Both players disconnected').catch((error: unknown) => {
          logger.error('Failed to close room after both players disconnected', {
            error: error instanceof Error ? error.message : String(error),
          });
        });
      }

      return;
    }

    this.clearTurnTimer(meta);
    this.clearDisconnectPause(meta);
    meta.pause = pauseBattle(meta, userId, this.reconnectTimeoutMs);
    const { deadline } = meta.pause;
    meta.disconnectTimer = setTimeout(() => {
      void this.closeDisconnectedRoom(meta, 'Reconnect window expired', {
        userId,
        deadline,
      }).catch((error: unknown) => {
        logger.error('Failed to close room after the reconnect window', {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }, this.reconnectTimeoutMs);
    meta.disconnectTimer.unref();
  }

  private resumeAfterReconnect(meta: RoomMeta, userId: string): void {
    const pause = meta.pause;

    if (!pause || pause.userId !== userId) {
      return;
    }

    this.clearDisconnectPause(meta);
    resumeBattle(meta);
    this.scheduleTurn(meta, pause.turnRemainingMs ?? this.turnTimeoutMs);

    const opponentId = getOpponentId(meta.game, userId);
    this.pauseIfNeeded(meta, opponentId);
  }

  private clearDisconnectPause(meta: RoomMeta): void {
    if (meta.disconnectTimer) {
      clearTimeout(meta.disconnectTimer);
      meta.disconnectTimer = undefined;
    }

    meta.pause = undefined;
  }

  private async closeDisconnectedRoom(
    meta: RoomMeta,
    reason: string,
    expected?: { userId: string; deadline: number },
  ): Promise<void> {
    if (this.store.get(meta.game.roomCode) !== meta || meta.game.status !== 'IN_PROGRESS') {
      return;
    }

    if (expected && (meta.pause?.userId !== expected.userId || meta.pause.deadline !== expected.deadline)) {
      return;
    }

    meta.game = await closeGame(meta.game.id);

    if (meta.battle) {
      meta.battle.currentTurnUserId = null;
      meta.battle.turnDeadline = null;
      meta.battle.winnerId = null;
    }

    this.clearDisconnectPause(meta);

    const view = toRoomView(meta);
    this.emitGameState(meta);
    this.roomStateListener?.(view);
    this.roomClosedListener?.({ roomCode: meta.game.roomCode, reason });
    this.removeRoom(meta.game.roomCode);
  }

  private areAllPlayersReady(meta: RoomMeta): boolean {
    const { game } = meta;

    return (
      meta.ready.get(game.player1Id) === true && game.player2Id !== null && meta.ready.get(game.player2Id) === true
    );
  }
}
