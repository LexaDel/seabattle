import type { PlacementPayload } from '@seabattle/game-protocol';

import { getShipPlacement } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import type { GameWithPlayers } from '../game/game.service.js';
import type { RoomMeta } from './room.model.js';

import { applyShot, createBattle, getOwnFieldSource, getTargetPlayer } from './room.battle.js';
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

function createInProgressMeta(battle: ReturnType<typeof createBattle>): RoomMeta {
  return {
    game: {
      ...game,
      status: 'IN_PROGRESS' as const,
      startedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    },
    battle,
    ready: new Map([
      ['user-1', true],
      ['user-2', true],
    ]),
    connections: new Map(),
  } as unknown as RoomMeta;
}

describe('applyShot', () => {
  it('modifies only the target field and keeps the turn after a hit', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);
    const ownBefore = getOwnFieldSource(battle, 'user-1', 'user-2');

    const result = applyShot(createInProgressMeta(battle), 'user-1', { x: 6, y: 0 });

    expect(result.cell.state).toBe('hit');
    expect(getTargetPlayer(battle, 'user-1').field[6].cells[0].state).toBe('hit');
    expect(getOwnFieldSource(battle, 'user-1', 'user-2').field).toBe(ownBefore.field);
    expect(getOwnFieldSource(battle, 'user-1', 'user-2').field[0].cells[0].state).toBe('empty');
    expect(battle.currentTurnUserId).toBe('user-1');
  });

  it('switches the turn after a miss', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);

    const result = applyShot(createInProgressMeta(battle), 'user-1', { x: 5, y: 0 });

    expect(result.cell.state).toBe('miss');
    expect(battle.currentTurnUserId).toBe('user-2');
  });

  it('allows the same player to shoot again after a hit', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);
    const meta = createInProgressMeta(battle);

    applyShot(meta, 'user-1', { x: 6, y: 0 });

    expect(() => applyShot(meta, 'user-1', { x: 7, y: 0 })).not.toThrow();
    expect(battle.currentTurnUserId).toBe('user-1');
  });

  it('throws when the same player shoots twice in a row after a miss', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);
    const meta = createInProgressMeta(battle);

    applyShot(meta, 'user-1', { x: 5, y: 0 });

    expect(() => applyShot(meta, 'user-1', { x: 6, y: 0 })).toThrow('Not your turn');
  });

  it('throws when the target cell has already been targeted', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);
    const meta = createInProgressMeta(battle);

    applyShot(meta, 'user-1', { x: 5, y: 0 });
    applyShot(meta, 'user-2', { x: 4, y: 0 });

    expect(() => applyShot(meta, 'user-1', { x: 5, y: 0 })).toThrow(
      'Cell is out of bounds or has already been targeted',
    );
  });

  it('disables surrounding cells after sinking a ship', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);
    const meta = createInProgressMeta(battle);
    const target = getTargetPlayer(battle, 'user-1');

    const result = applyShot(meta, 'user-1', { x: 3, y: 5 });

    expect(result.cell.state).toBe('hit');
    expect(target.misses).toBe(0);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        expect(target.field[3 + dx].cells[5 + dy].state).toBe('miss');
      }
    }

    expect(() => applyShot(meta, 'user-1', { x: 3, y: 4 })).toThrow(
      'Cell is out of bounds or has already been targeted',
    );
  });
});

describe('battle player helpers', () => {
  it('getTargetPlayer returns the entry containing the opponent field', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);

    const player1Target = getTargetPlayer(battle, 'user-1');
    const player2Target = getTargetPlayer(battle, 'user-2');

    expect(player1Target.field).toBe(player2Placement.field);
    expect(player1Target.ships).toBe(player2Placement.ships);
    expect(getShipPlacement(player1Target.field, 9)).toEqual({
      x: 6,
      y: 0,
      orientation: 'horizontal',
      size: 4,
    });

    expect(player2Target.field).toBe(player1Placement.field);
    expect(player2Target.ships).toBe(player1Placement.ships);
    expect(getShipPlacement(player2Target.field, 9)).toEqual({
      x: 0,
      y: 0,
      orientation: 'horizontal',
      size: 4,
    });
  });

  it('getOwnFieldSource returns the entry containing the own field', () => {
    const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
    const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });
    const battle = createBattle(game, player1Placement, player2Placement);

    const player1Own = getOwnFieldSource(battle, 'user-1', 'user-2');
    const player2Own = getOwnFieldSource(battle, 'user-2', 'user-1');

    expect(player1Own.field).toBe(player1Placement.field);
    expect(player1Own.ships).toBe(player1Placement.ships);
    expect(getShipPlacement(player1Own.field, 9)).toEqual({
      x: 0,
      y: 0,
      orientation: 'horizontal',
      size: 4,
    });

    expect(player2Own.field).toBe(player2Placement.field);
    expect(player2Own.ships).toBe(player2Placement.ships);
    expect(getShipPlacement(player2Own.field, 9)).toEqual({
      x: 6,
      y: 0,
      orientation: 'horizontal',
      size: 4,
    });
  });
});
