import type { PlayerInfo } from '@seabattle/game-core';

import { createInitialState } from '@/widgets/battleship';
import { ply } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { createLocalGameView } from './createLocalGameView';

const EXPECTED_SIZES = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];

describe('createLocalGameView', () => {
  it('builds a sorted full fleet for a human and the computer', () => {
    const state = createInitialState(['Alice']);
    const view = createLocalGameView(state, ['Alice']);

    expect(view.players.map((player) => player.name)).toEqual(['Alice', 'computer']);

    for (const player of view.players) {
      expect(player.fleet?.total).toBe(10);
      expect(player.fleet?.remaining).toBe(10);
      expect(player.fleet?.ships.map((ship) => ship.size)).toEqual(EXPECTED_SIZES);
      expect(player.fleet?.ships.every((ship) => ship.sunk === false)).toBe(true);
      expect(player.fleet?.ships.every((ship) => !('health' in ship))).toBe(true);
    }
  });

  it('keeps a full fleet for two local players', () => {
    const state = createInitialState(['Alice', 'Bob']);
    const view = createLocalGameView(state, ['Alice', 'Bob']);

    expect(view.players).toHaveLength(2);
    expect(view.players.map((player) => player.name)).toEqual(['Alice', 'Bob']);
    expect(view.players.every((player) => player.fleet?.ships.length === 10)).toBe(true);
  });

  it('reports sunk ships without exposing partial damage', () => {
    const state = createInitialState(['Alice', 'Bob']);
    const alice = state.Alice as PlayerInfo;
    const cells = alice.field.flatMap((row) => row.cells);
    const singleCell = cells.find((cell) => cell.ship >= 0 && alice.ships.get(cell.ship)?.getSize() === 1)!;
    const multiCell = cells.find((cell) => cell.ship >= 0 && (alice.ships.get(cell.ship)?.getSize() ?? 0) > 1)!;

    ply(multiCell, alice, 'Alice');

    let view = createLocalGameView(state, ['Alice', 'Bob']);
    let aliceFleet = view.players[0].fleet!;
    let bobFleet = view.players[1].fleet!;

    expect(aliceFleet.remaining).toBe(10);
    expect(aliceFleet.ships.find((ship) => ship.id === multiCell.ship)?.sunk).toBe(false);
    expect(bobFleet.remaining).toBe(10);
    expect(bobFleet.ships.find((ship) => ship.id === multiCell.ship)?.sunk).toBe(false);

    ply(singleCell, alice, 'Alice');

    view = createLocalGameView(state, ['Alice', 'Bob']);
    aliceFleet = view.players[0].fleet!;
    bobFleet = view.players[1].fleet!;

    expect(aliceFleet.total).toBe(10);
    expect(aliceFleet.remaining).toBe(10);
    expect(aliceFleet.ships.find((ship) => ship.id === singleCell.ship)?.sunk).toBe(false);
    expect(bobFleet.total).toBe(10);
    expect(bobFleet.remaining).toBe(9);
    expect(bobFleet.ships.find((ship) => ship.id === singleCell.ship)).toEqual({
      id: singleCell.ship,
      size: 1,
      sunk: true,
    });
    expect(bobFleet.ships.find((ship) => ship.id === multiCell.ship)?.sunk).toBe(false);
  });

  it('shows each player own fleet after the opponent shoots back', () => {
    const state = createInitialState(['Alice', 'Bob']);
    const bob = state.Bob as PlayerInfo;
    const cells = bob.field.flatMap((row) => row.cells);
    const singleCell = cells.find((cell) => cell.ship >= 0 && bob.ships.get(cell.ship)?.getSize() === 1)!;

    ply(singleCell, bob, 'Bob');

    const view = createLocalGameView(state, ['Alice', 'Bob']);
    const aliceFleet = view.players[0].fleet!;
    const bobFleet = view.players[1].fleet!;

    expect(aliceFleet.remaining).toBe(9);
    expect(aliceFleet.ships.find((ship) => ship.id === singleCell.ship)).toEqual({
      id: singleCell.ship,
      size: 1,
      sunk: true,
    });
    expect(bobFleet.remaining).toBe(10);
    expect(bobFleet.ships.find((ship) => ship.id === singleCell.ship)?.sunk).toBe(false);
  });
});
