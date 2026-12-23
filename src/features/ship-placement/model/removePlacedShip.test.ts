import { createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { removePlacedShip } from './removePlacedShip';
import { toGameOrientation } from './toGameOrientation';

describe('removePlacedShip', () => {
  it('clears all cells of the ship without mutating the source field', () => {
    const field = createField(4);
    placeShip(field, 2, 3, {
      x: 1,
      y: 0,
      orientation: toGameOrientation(ORIENTATION.HORIZONTAL),
    });

    const nextField = removePlacedShip(field, 2);

    expect(nextField).not.toBe(field);
    expect(nextField[1].cells[0].ship).toBe(-1);
    expect(nextField[1].cells[1].ship).toBe(-1);
    expect(nextField[1].cells[2].ship).toBe(-1);
    expect(nextField[1].cells[0].state).toBe('empty');
    expect(field[1].cells[0].ship).toBe(2);
  });

  it('keeps other ships intact', () => {
    const field = createField(4);
    placeShip(field, 1, 2, {
      x: 0,
      y: 0,
      orientation: toGameOrientation(ORIENTATION.HORIZONTAL),
    });
    placeShip(field, 2, 2, {
      x: 2,
      y: 2,
      orientation: toGameOrientation(ORIENTATION.HORIZONTAL),
    });

    const nextField = removePlacedShip(field, 1);

    expect(nextField[0].cells[0].ship).toBe(-1);
    expect(nextField[2].cells[2].ship).toBe(2);
    expect(nextField[2].cells[3].ship).toBe(2);
  });
});
