import type { PlayerInfo, PreparedPlacement } from '@seabattle/game-core';
import type { GameStateEvent, RoomView } from '@seabattle/game-protocol';

import type { GameWithPlayers } from '../game/game.service.js';

import { ApiError } from '../../utils/ApiError.js';

export interface BattleState {
  players: Map<string, PlayerInfo>;
  currentTurnUserId: string | null;
  turnDeadline: number | null;
  winnerId: string | null;
  message: string;
}

export type GameStateListener = (events: GameStateEvent[]) => void;
export type RoomStateListener = (view: RoomView) => void;
export type RoomClosedListener = (event: { roomCode: string; reason: string }) => void;

export interface DisconnectPause {
  userId: string;
  deadline: number;
  turnRemainingMs: number | null;
}

export interface PlacementState {
  deadline: number;
  placements: Map<string, PreparedPlacement>;
  finishing: boolean;
}

export interface RoomMeta {
  game: GameWithPlayers;
  ready: Map<string, boolean>;
  connections: Map<string, Set<string>>;
  battle?: BattleState;
  turnTimer?: NodeJS.Timeout;
  pause?: DisconnectPause;
  disconnectTimer?: NodeJS.Timeout;
  placement?: PlacementState;
  placementTimer?: NodeJS.Timeout;
}

export interface SocketMembership {
  roomCode: string;
  userId: string;
}

export function createRoomMeta(game: GameWithPlayers): RoomMeta {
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

export function assertParticipant(game: GameWithPlayers, userId: string): void {
  if (game.player1Id !== userId && game.player2Id !== userId) {
    throw new ApiError('Player is not a participant of this room', 403);
  }
}

export function getOpponentId(game: GameWithPlayers, userId: string): string {
  if (!game.player2Id) {
    throw new ApiError('Game needs two players', 400);
  }

  return game.player1Id === userId ? game.player2Id : game.player1Id;
}

export function getDisplayName(game: GameWithPlayers, userId: string): string {
  if (game.player1Id === userId) {
    return game.player1.displayName;
  }

  return game.player2?.displayName ?? 'соперник';
}

export function normalizeRoomCode(roomCode: string): string {
  if (typeof roomCode !== 'string' || roomCode.trim().length === 0) {
    throw new ApiError('Room code is required', 400);
  }

  return roomCode.trim().toUpperCase();
}
