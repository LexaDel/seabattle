import type { Coordinate, PlayerInfo, RandomFn } from '@seabattle/game-core';

import {
  checkCoordinate,
  createField,
  createShips,
  fillRandom,
  highlightRiskCells,
  listOfShip,
  ply,
  SIZE_FIELD,
} from '@seabattle/game-core';

import type { GameWithPlayers } from '../game/game.service.js';

import { ApiError } from '../../utils/ApiError.js';
import {
  assertParticipant,
  getDisplayName,
  getOpponentId,
  type BattleState,
  type DisconnectPause,
  type RoomMeta,
} from './room.model.js';

export interface ShotOutcome {
  cell: {
    x: number;
    y: number;
    state: string;
  };
  message: string;
  winnerId: string | null;
}

export function createBattle(game: GameWithPlayers, rng: RandomFn): BattleState {
  if (!game.player2Id) {
    throw new ApiError('Game needs two players', 400);
  }

  const field1 = createField(SIZE_FIELD);
  const field2 = createField(SIZE_FIELD);
  const ships1 = createShips(listOfShip);
  const ships2 = createShips(listOfShip);

  fillRandom(field1, ships1, rng);
  fillRandom(field2, ships2, rng);

  const players = new Map<string, PlayerInfo>();
  players.set(game.player1Id, createPlayer(game.player1Id, field2, ships2));
  players.set(game.player2Id, createPlayer(game.player2Id, field1, ships1));

  return {
    players,
    currentTurnUserId: game.player1Id,
    turnDeadline: null,
    winnerId: null,
    message: `Ходит ${game.player1.displayName}`,
  };
}

export function applyShot(meta: RoomMeta, userId: string, coordinate: Coordinate): ShotOutcome {
  if (meta.game.status !== 'IN_PROGRESS' || !meta.battle) {
    throw new ApiError('Game is not in progress', 409);
  }

  if (meta.pause) {
    throw new ApiError('Game is paused while waiting for a player to reconnect', 409);
  }

  assertParticipant(meta.game, userId);
  const battle = meta.battle;

  if (battle.currentTurnUserId !== userId) {
    throw new ApiError('Not your turn', 403);
  }

  assertCoordinate(coordinate);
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
    battle.winnerId = result.winner;
    battle.currentTurnUserId = null;
    battle.turnDeadline = null;
  } else {
    battle.currentTurnUserId = getOpponentId(meta.game, userId);
  }

  return {
    cell: { x: coordinate.x, y: coordinate.y, state: cell.state },
    message: result.message,
    winnerId: result.winner || null,
  };
}

export function advanceTurnAfterTimeout(meta: RoomMeta, expectedTurn: string, expectedDeadline: number): boolean {
  const { battle } = meta;

  if (
    !battle ||
    meta.game.status !== 'IN_PROGRESS' ||
    battle.currentTurnUserId !== expectedTurn ||
    battle.turnDeadline !== expectedDeadline
  ) {
    return false;
  }

  battle.currentTurnUserId = getOpponentId(meta.game, expectedTurn);
  const nextPlayerName =
    battle.currentTurnUserId === meta.game.player1Id ? meta.game.player1.displayName : meta.game.player2?.displayName;
  battle.message = `Время хода истекло. Ходит ${nextPlayerName ?? 'соперник'}`;
  return true;
}

export function markForfeit(meta: RoomMeta): void {
  if (meta.battle) {
    meta.battle.winnerId = meta.game.winnerId;
    meta.battle.currentTurnUserId = null;
    meta.battle.turnDeadline = null;
  }
}

export function pauseBattle(meta: RoomMeta, userId: string, reconnectTimeoutMs: number): DisconnectPause {
  const now = Date.now();
  const { battle } = meta;
  const turnRemainingMs = battle?.turnDeadline ? Math.max(0, battle.turnDeadline - now) : null;

  if (battle) {
    battle.turnDeadline = null;
    battle.message = `${getDisplayName(meta.game, userId)} отключился. Ожидание переподключения`;
  }

  return { userId, deadline: now + reconnectTimeoutMs, turnRemainingMs };
}

export function resumeBattle(meta: RoomMeta): void {
  const { battle } = meta;

  if (battle?.currentTurnUserId) {
    battle.message = `Ходит ${getDisplayName(meta.game, battle.currentTurnUserId)}`;
  }
}

function createPlayer(name: string, field: PlayerInfo['field'], ships: PlayerInfo['ships']): PlayerInfo {
  return {
    name,
    field,
    history: { steps: [] },
    ships,
    isPC: false,
    kills: 0,
    misses: 0,
  };
}

function assertCoordinate(coordinate: Coordinate): void {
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
