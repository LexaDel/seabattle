// @vitest-environment node
import type { PreparedPlacement } from '@seabattle/game-core';

import { createField, createShips, listOfShip, ORIENTATION, placeShip, SIZE_FIELD } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { toPlacementPayload } from './toPlacementPayload';

function createPreparedPlacement(): PreparedPlacement {
  const field = createField(SIZE_FIELD);
  const ships = createShips(listOfShip);
  const placements: [number, number, number, number, ORIENTATION][] = [
    [9, 4, 0, 0, ORIENTATION.HORIZONTAL],
    [8, 3, 5, 0, ORIENTATION.VERTICAL],
    [7, 3, 0, 2, ORIENTATION.HORIZONTAL],
    [6, 2, 0, 4, ORIENTATION.VERTICAL],
    [5, 2, 7, 2, ORIENTATION.HORIZONTAL],
    [4, 2, 7, 0, ORIENTATION.HORIZONTAL],
    [0, 1, 0, 7, ORIENTATION.HORIZONTAL],
    [1, 1, 2, 7, ORIENTATION.HORIZONTAL],
    [2, 1, 4, 7, ORIENTATION.HORIZONTAL],
    [3, 1, 6, 7, ORIENTATION.HORIZONTAL],
  ];

  for (const [id, size, x, y, orientation] of placements) {
    expect(placeShip(field, id, size, { x, y, orientation })).toBe(true);
  }

  return { field, ships };
}

describe('toPlacementPayload', () => {
  it('extracts plain ship anchors and orientations from the field', () => {
    const placement = createPreparedPlacement();

    expect(toPlacementPayload('abc23456', placement)).toEqual({
      roomCode: 'abc23456',
      ships: [
        { id: 0, x: 0, y: 7, orientation: 'horizontal' },
        { id: 1, x: 2, y: 7, orientation: 'horizontal' },
        { id: 2, x: 4, y: 7, orientation: 'horizontal' },
        { id: 3, x: 6, y: 7, orientation: 'horizontal' },
        { id: 4, x: 7, y: 0, orientation: 'horizontal' },
        { id: 5, x: 7, y: 2, orientation: 'horizontal' },
        { id: 6, x: 0, y: 4, orientation: 'vertical' },
        { id: 7, x: 0, y: 2, orientation: 'horizontal' },
        { id: 8, x: 5, y: 0, orientation: 'vertical' },
        { id: 9, x: 0, y: 0, orientation: 'horizontal' },
      ],
    });
  });

  it('does not serialize ship classes, Map instances or health values', () => {
    const payload = toPlacementPayload('ABC23456', createPreparedPlacement());
    const ship = payload.ships[0];

    expect(Object.keys(ship)).toEqual(['id', 'x', 'y', 'orientation']);
    expect(ship).not.toHaveProperty('health');
    expect(ship).not.toHaveProperty('size');
    expect(JSON.stringify(payload)).not.toContain('health');
  });

  it('rejects an unplaced ship', () => {
    const placement = createPreparedPlacement();
    placement.field[0].cells[7].ship = -1;

    expect(() => toPlacementPayload('ABC23456', placement)).toThrow(
      'Ship 0 is missing or has invalid placement on the field',
    );
  });

  it('rejects a non-linear ship placement', () => {
    const placement = createPreparedPlacement();
    placement.field[8].cells[0].ship = -1;
    placement.field[8].cells[1].ship = 4;

    expect(() => toPlacementPayload('ABC23456', placement)).toThrow(
      'Ship 4 is missing or has invalid placement on the field',
    );
  });
});
