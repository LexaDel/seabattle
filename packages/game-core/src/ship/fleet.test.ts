// @vitest-environment node
import { describe, expect, it } from 'vitest';

import type { PlayerInfo } from '../player/player';

import { createField } from '../field/createField';
import { collectPlayerFleetShips } from './fleet';
import { Ship } from './ship';

function createPlayer(overrides: Partial<PlayerInfo> = {}): PlayerInfo {
  return {
    name: 'Alice',
    kills: 0,
    misses: 0,
    field: createField(10),
    history: { steps: [] },
    ships: new Map(),
    isPC: false,
    ...overrides,
  };
}

describe('collectPlayerFleetShips', () => {
  it('returns an empty list when neither field nor ships have vessels', () => {
    expect(collectPlayerFleetShips(createPlayer())).toEqual([]);
  });

  it('collects field ships with sizes, health and descending size order', () => {
    const field = createField(10);
    field[0].cells[0].ship = 9;
    field[0].cells[1].ship = 9;
    field[0].cells[2].ship = 9;
    field[0].cells[3].ship = 9;
    field[1].cells[0].ship = 4;
    field[1].cells[1].ship = 4;
    field[2].cells[0].ship = 7;

    const ships = new Map([
      [9, new Ship(4, 2)],
      [4, new Ship(2, 1)],
    ]);

    expect(collectPlayerFleetShips(createPlayer({ field, ships }))).toEqual([
      { id: 9, size: 4, health: 2 },
      { id: 4, size: 2, health: 1 },
      { id: 7, size: 1, health: 0 },
    ]);
  });

  it('keeps ships map entries that are missing from the field', () => {
    const ships = new Map([
      [5, new Ship(1)],
      [1, new Ship(3, 1)],
      [3, new Ship(3)],
    ]);

    expect(collectPlayerFleetShips(createPlayer({ ships }))).toEqual([
      { id: 1, size: 3, health: 1 },
      { id: 3, size: 3, health: 3 },
      { id: 5, size: 1, health: 1 },
    ]);
  });

  it('sorts ships of the same size by id', () => {
    const field = createField(10);
    field[0].cells[0].ship = 8;
    field[0].cells[1].ship = 8;
    field[0].cells[2].ship = 7;
    field[0].cells[3].ship = 7;

    expect(collectPlayerFleetShips(createPlayer({ field }))).toEqual([
      { id: 7, size: 2, health: 0 },
      { id: 8, size: 2, health: 0 },
    ]);
  });
});
