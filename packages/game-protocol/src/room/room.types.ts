import type { ErrorCode } from '../errors';

export type RoomStatus = 'PENDING' | 'IN_PROGRESS' | 'FINISHED' | 'FORFEITED';

export interface RoomPlayerView {
  id: string;
  displayName: string;
  ready: boolean;
  connected: boolean;
}

export interface GamePlayerView {
  id: string;
  displayName: string;
  kills: number;
  misses: number;
}

export interface PlayerShipView {
  id: number;
  size: number;
  sunk: boolean;
}

export interface PlayerFleetView {
  total: number;
  remaining: number;
  /** Revealed ships: the full fleet for the viewer, only sunk ships for the opponent. */
  ships: PlayerShipView[];
}

export interface GameStateView {
  roomCode: string;
  status: RoomStatus;
  currentTurnUserId: string | null;
  turnDeadline: string | null;
  winnerId: string | null;
  message: string;
  players: GamePlayerView[];
  pausedUserId: string | null;
  reconnectDeadline: string | null;
}

export type FieldCellState = 'empty' | 'miss' | 'hit' | 'sunk';

export interface FieldCellView {
  x: number;
  y: number;
  state: FieldCellState;
  /** Ship id on the player's own field, `-1` for unknown or empty cells. */
  ship: number;
  highlight: boolean;
}

export interface FieldRowView {
  x: number;
  cells: FieldCellView[];
}

export interface FieldView {
  size: number;
  rows: FieldRowView[];
}

export interface PlayerGameView {
  game: GameStateView;
  ownField: FieldView;
  enemyField: FieldView;
  ownFleet: PlayerFleetView;
  enemyFleet: PlayerFleetView;
}

export interface GameStateEvent {
  userId: string;
  view: PlayerGameView;
}

export interface RoomPlacementView {
  deadline: string;
  readyPlayerIds: string[];
}

export interface RoomView {
  roomCode: string;
  status: RoomStatus;
  players: RoomPlayerView[];
  winnerId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  expiresAt: string | null;
  game: GameStateView | null;
  placement: RoomPlacementView | null;
}

export type LeaveRoomResult = { closed: false; view: RoomView } | { closed: true; roomCode: string };

export type PlacementResult = RoomView;

export interface ShotResult {
  cell: {
    x: number;
    y: number;
    state: string;
  };
  message: string;
  view: PlayerGameView;
}

export interface RoomClosedEvent {
  roomCode: string;
  reason: string;
}

export interface RoomErrorEvent {
  message: string;
  code?: ErrorCode;
}
