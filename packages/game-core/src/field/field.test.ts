// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import type { Cell } from '../cell/cell';
import type { Row } from './field.types';

import { CELL_STATE } from '../cell/cell';
import { createShips, listOfShip } from '../ship/ship';
import { checkCoordinate } from './checkCoordinate';
import { createField } from './createField';
import { fillRandom } from './fillRandom';

function collectCells(field: Row[]): Cell[] {
  return field.reduce<Cell[]>((cells, row) => cells.concat(row.cells), []);
}

describe('createField', () => {
  it('creates a square field with coordinates and empty cells', () => {
    const field = createField(3);

    expect(field).toHaveLength(3);
    field.forEach((row, x) => {
      expect(row.x).toBe(x);
      expect(row.cells).toHaveLength(3);
      row.cells.forEach((cell, y) => {
        expect(cell).toEqual({
          x,
          y,
          state: CELL_STATE.EMPTY,
          ship: -1,
          highlight: false,
        });
      });
    });
  });

  it('creates an empty field for size 0', () => {
    expect(createField(0)).toEqual([]);
  });
});

describe('checkCoordinate', () => {
  it('accepts empty cells inside the field', () => {
    const field = createField(10);

    expect(checkCoordinate(field, { x: 0, y: 0 })).toBe(true);
    expect(checkCoordinate(field, { x: 9, y: 9 })).toBe(true);
  });

  it('rejects coordinates outside the field', () => {
    const field = createField(10);

    expect(checkCoordinate(field, { x: -1, y: 0 })).toBe(false);
    expect(checkCoordinate(field, { x: 0, y: -1 })).toBe(false);
    expect(checkCoordinate(field, { x: 10, y: 0 })).toBe(false);
    expect(checkCoordinate(field, { x: 0, y: 10 })).toBe(false);
  });

  it('rejects cells that were already shot and allows ship cells', () => {
    const field = createField(10);

    field[0].cells[0].state = CELL_STATE.HIT;
    field[0].cells[1].state = CELL_STATE.MISS;
    field[0].cells[2].state = CELL_STATE.SHIP;

    expect(checkCoordinate(field, { x: 0, y: 0 })).toBe(false);
    expect(checkCoordinate(field, { x: 0, y: 1 })).toBe(false);
    expect(checkCoordinate(field, { x: 0, y: 2 })).toBe(true);
  });
});

describe('fillRandom', () => {
  it('places every ship exactly once and keeps ships from touching including diagonally', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const field = createField(10);
    const ships = createShips(listOfShip);

    fillRandom(field, ships);

    const cells = collectCells(field);
    expect(cells.filter((cell) => cell.ship !== -1)).toHaveLength(20);

    ships.forEach((ship, shipId) => {
      expect(cells.filter((cell) => cell.ship === shipId)).toHaveLength(ship.getSize());
    });

    cells.forEach((cell) => {
      if (cell.ship === -1) return;

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          const x = cell.x + dx;
          const y = cell.y + dy;
          if (x < 0 || x >= field.length || y < 0 || y >= field[x].cells.length) continue;

          const neighbour = field[x].cells[y];
          if (neighbour.ship !== -1) {
            expect(neighbour.ship).toBe(cell.ship);
          }
        }
      }
    });
  });

  it('does nothing for an empty ship list', () => {
    const field = createField(3);

    fillRandom(field, new Map());

    expect(collectCells(field).every((cell) => cell.ship === -1)).toBe(true);
  });

  it('does not place a ship when there is no room for it', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const field = createField(2);
    const ships = createShips([{ size: 3 }]);

    fillRandom(field, ships);

    expect(collectCells(field).every((cell) => cell.ship === -1)).toBe(true);
  });
});
