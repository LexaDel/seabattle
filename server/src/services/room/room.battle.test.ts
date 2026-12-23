import type { PlacementPayload } from '@seabattle/game-protocol';

import { getShipPlacement } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import type { GameWithPlayers } from '../game/game.service.js';

import { createBattle } from './room.battle.js';
import { toPreparedPlacement } from './room.placement.js';

const PLAYER1_SHIPS: PlacementPayload['ships'] = [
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
];

const PLAYER2_SHIPS: PlacementPayload['ships'] = [
  { id: 9, x: 6, y: 0, orientation: 'horizontal' },
  { id: 7, x: 0, y: 0, orientation: 'horizontal' },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' },
  { id: 6, x: 0, y: 4, orientation: 'vertical' },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' },
  { id: 3, x: 4, y: 9, orientation: 'horizontal' },
];

const game = {
  id: 'game-1',
  roomCode: 'ABC23456',
  player1Id: 'user-1',
  player2Id: 'user-2',
  player1: { id: 'user-1', email: 'host@example.com', displayName: 'Host' },
  player2: { id: 'user-2', email: 'guest@example.com', displayName: 'Guest' },
} as GameWithPlayers;

describe('createBattle', () => {
  it('stores the opponent placement in each player battle state', () => {
    const player1Placement = toPreparedPlacement({
      roomCode: 'ABC23456',
      ships: PLAYER1_SHIPS,
    });
    const player2Placement = toPreparedPlacement({
      roomCode: 'ABC23456',
      ships: PLAYER2_SHIPS,
    });

    const battle = createBattle(game, player1Placement, player2Placement);

    const player1State = battle.players.get('user-1');
    const player2State = battle.players.get('user-2');

    expect(player1State?.field).toBe(player2Placement.field);
    expect(player1State?.ships).toBe(player2Placement.ships);
    expect(player2State?.field).toBe(player1Placement.field);
    expect(player2State?.ships).toBe(player1Placement.ships);
    expect(getShipPlacement(player1State!.field, 9)).toEqual({
      x: 6,
      y: 0,
      orientation: 'horizontal',
      size: 4,
    });
    expect(getShipPlacement(player2State!.field, 9)).toEqual({
      x: 0,
      y: 0,
      orientation: 'horizontal',
      size: 4,
    });
    expect(battle.currentTurnUserId).toBe('user-1');
    expect(battle.turnDeadline).toBeNull();
    expect(battle.winnerId).toBeNull();
  });

  it('requires two players', () => {
    const placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });

    expect(() =>
      createBattle({ ...game, player2Id: null, player2: null } as unknown as GameWithPlayers, placement, placement),
    ).toThrow('Game needs two players');
  });
});
