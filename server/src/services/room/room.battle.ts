import type { Coordinate, PlayerInfo, PreparedPlacement } from '@seabattle/game-core';

import { checkCoordinate, highlightRiskCells, ply, SIZE_FIELD } from '@seabattle/game-core';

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

/**
 * Returns the PlayerInfo whose field the given user is shooting at.
 * In the game-core model a PlayerInfo stores the target field, not the owner's field.
 */
export function getTargetPlayer(battle: BattleState, userId: string): PlayerInfo {
  const player = battle.players.get(userId);

  if (!player) {
    throw new ApiError('Player state is not initialized', 500);
  }

  return player;
}

/**
 * Returns the PlayerInfo that contains the given user's own field.
 * Because of the game-core model this is stored under the opponent's entry.
 */
export function getOwnFieldSource(battle: BattleState, userId: string, opponentId: string): PlayerInfo {
  const player = battle.players.get(opponentId);

  if (!player) {
    throw new ApiError('Player state is not initialized', 500);
  }

  return player;
}

export function createBattle(
  game: GameWithPlayers,
  player1Placement: PreparedPlacement,
  player2Placement: PreparedPlacement,
): BattleState {
  if (!game.player2Id) {
    throw new ApiError('Game needs two players', 400);
  }

  const players = new Map<string, PlayerInfo>();
  // In the game-core model a PlayerInfo stores the field this player is shooting at,
  // not the player's own field. This matches the local game setup in createInitialState.
  players.set(game.player1Id, createPlayer(game.player1Id, player2Placement.field, player2Placement.ships));
  players.set(game.player2Id, createPlayer(game.player2Id, player1Placement.field, player1Placement.ships));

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
  const targetPlayer = getTargetPlayer(battle, userId);

  if (!checkCoordinate(targetPlayer.field, coordinate)) {
    throw new ApiError('Cell is out of bounds or has already been targeted', 400);
  }

  const cell = targetPlayer.field[coordinate.x].cells[coordinate.y];
  const isHit = cell.ship !== -1;
  const result = ply(cell, targetPlayer, battle.currentTurnUserId);
  highlightRiskCells(targetPlayer.field, cell);
  battle.message = result.message;

  if (result.winner) {
    battle.winnerId = result.winner;
    battle.currentTurnUserId = null;
    battle.turnDeadline = null;
  } else {
    battle.currentTurnUserId = isHit ? userId : getOpponentId(meta.game, userId);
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
