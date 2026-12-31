import type { PlayerInfo } from '@seabattle/game-core';

import { CELL_STATE, createField, createShips, listOfShip, placeShip, SIZE_FIELD } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { buildMatchBoardSnapshot, liveMatchDataSchema } from './liveMatch.js';

function createPlayerWithShips(): PlayerInfo {
  const field = createField(SIZE_FIELD);
  const ships = createShips(listOfShip);
  const fourDeckShip = ships.get(9)!;

  placeShip(field, 9, fourDeckShip.getSize(), { x: 0, y: 0, orientation: 'horizontal' as never });

  return {
    name: 'player-1',
    field,
    ships,
    history: { steps: [] },
    isPC: false,
    kills: 0,
    misses: 0,
  };
}

describe('buildMatchBoardSnapshot', () => {
  it('serializes a versioned board with cells and ships', () => {
    const player = createPlayerWithShips();
    const snapshot = buildMatchBoardSnapshot(player);

    expect(snapshot.version).toBe(1);
    expect(snapshot.fieldSize).toBe(SIZE_FIELD);
    expect(snapshot.cells).toHaveLength(SIZE_FIELD * SIZE_FIELD);
    expect(snapshot.ships).toHaveLength(10);
    expect(snapshot.cells[0]).toEqual({ x: 0, y: 0, state: 'empty', shipId: 9 });
    expect(snapshot.ships.find((ship) => ship.id === 9)).toEqual({
      id: 9,
      size: 4,
      sunk: false,
      cells: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
        { x: 3, y: 0 },
      ],
    });
  });

  it('marks hit, miss and sunk cells correctly', () => {
    const player = createPlayerWithShips();
    const ships = player.ships;
    const fourDeckShip = ships.get(9)!;

    for (let x = 0; x < 4; x += 1) {
      player.field[x].cells[0].state = CELL_STATE.HIT;
      fourDeckShip.hit();
    }

    ships.delete(9);
    player.field[5].cells[5].state = CELL_STATE.MISS;

    const snapshot = buildMatchBoardSnapshot(player);
    const sunkShip = snapshot.ships.find((ship) => ship.id === 9);

    expect(sunkShip?.sunk).toBe(true);
    expect(snapshot.cells.find((cell) => cell.x === 0 && cell.y === 0)).toEqual({
      x: 0,
      y: 0,
      state: 'sunk',
      shipId: 9,
    });
    expect(snapshot.cells.find((cell) => cell.x === 5 && cell.y === 5)).toEqual({
      x: 5,
      y: 5,
      state: 'miss',
      shipId: null,
    });
  });

  it('preserves automatic miss marks separately from player misses', () => {
    const player = createPlayerWithShips();
    player.field[5].cells[5].state = CELL_STATE.MISS;
    player.field[5].cells[5].auto = true;

    const snapshot = buildMatchBoardSnapshot(player);

    expect(snapshot.cells.find((cell) => cell.x === 5 && cell.y === 5)).toEqual({
      x: 5,
      y: 5,
      state: 'miss',
      shipId: null,
      auto: true,
    });
  });
});

describe('liveMatchDataSchema', () => {
  it('validates complete live match data and rejects inconsistent stats', () => {
    const player = createPlayerWithShips();
    const side = {
      shots: 2,
      hits: 1,
      misses: 1,
      shipStats: [
        { shipSize: 1, count: 0 },
        { shipSize: 2, count: 0 },
        { shipSize: 3, count: 0 },
        { shipSize: 4, count: 0 },
      ],
      board: buildMatchBoardSnapshot(player),
    };

    expect(liveMatchDataSchema.safeParse({ player1: side, player2: side }).success).toBe(true);
    expect(liveMatchDataSchema.safeParse({ player1: { ...side, shots: 3 }, player2: side }).success).toBe(false);
    expect(
      liveMatchDataSchema.safeParse({
        player1: { ...side, shipStats: side.shipStats.slice(0, 3) },
        player2: side,
      }).success,
    ).toBe(false);
  });
});
