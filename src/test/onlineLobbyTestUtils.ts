import type { FieldView, GameStateView, PlayerGameView, RoomPlayerView, RoomView } from '@seabattle/game-protocol';

import { createFleetView, createHiddenFleetView } from './fleetTestUtils';

export const LOBBY_HOST: RoomPlayerView = {
  id: 'user-1',
  displayName: 'Alice',
  ready: false,
  connected: true,
};

export const LOBBY_GUEST: RoomPlayerView = {
  id: 'user-2',
  displayName: 'Bob',
  ready: false,
  connected: true,
};

export function createFieldView(overrides: Partial<FieldView> = {}): FieldView {
  return {
    size: 10,
    rows: Array.from({ length: 10 }, (_row, rowIndex) => ({
      x: rowIndex,
      cells: Array.from({ length: 10 }, (_cell, cellIndex) => ({
        x: rowIndex,
        y: cellIndex,
        state: 'empty' as const,
        ship: -1,
        highlight: false,
      })),
    })),
    ...overrides,
  };
}

export function createPlayerGameView(
  overrides: Partial<Omit<PlayerGameView, 'game' | 'ownField' | 'enemyField' | 'ownFleet' | 'enemyFleet'>> & {
    game?: Partial<GameStateView>;
    ownField?: FieldView;
    enemyField?: FieldView;
    ownFleet?: PlayerGameView['ownFleet'];
    enemyFleet?: PlayerGameView['enemyFleet'];
  } = {},
): PlayerGameView {
  const { game: gameOverrides, ownField, enemyField, ownFleet, enemyFleet, ...rest } = overrides;

  return {
    game: {
      roomCode: 'ABC23456',
      status: 'IN_PROGRESS',
      currentTurnUserId: 'user-1',
      turnDeadline: null,
      winnerId: null,
      message: 'Ходит Alice',
      players: [
        { id: 'user-1', displayName: 'Alice', kills: 0, misses: 0 },
        { id: 'user-2', displayName: 'Bob', kills: 0, misses: 0 },
      ],
      pausedUserId: null,
      reconnectDeadline: null,
      ...gameOverrides,
    },
    ownField: ownField ?? createFieldView(),
    enemyField: enemyField ?? createFieldView(),
    ownFleet: ownFleet ?? createFleetView(),
    enemyFleet: enemyFleet ?? createHiddenFleetView(),
    ...rest,
  };
}

export function createRoomView(overrides: Partial<RoomView> = {}): RoomView {
  return {
    roomCode: 'ABC23456',
    status: 'PENDING',
    players: [LOBBY_HOST],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: null,
    game: null,
    placement: null,
    ...overrides,
  };
}
