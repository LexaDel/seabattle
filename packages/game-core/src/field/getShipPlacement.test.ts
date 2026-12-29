// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { createField } from './createField';
import { ORIENTATION } from './field.constants';
import { getShipPlacement } from './getShipPlacement';
import { placeShip } from './placeShip';

describe('getShipPlacement', () => {
  it('returns null when the ship is not on the field', () => {
    expect(getShipPlacement(createField(10), 0)).toBeNull();
  });

  it('extracts a horizontal ship anchor and size', () => {
    const field = createField(10);
    placeShip(field, 9, 4, { x: 2, y: 3, orientation: ORIENTATION.HORIZONTAL });

    expect(getShipPlacement(field, 9)).toEqual({
      x: 2,
      y: 3,
      orientation: ORIENTATION.HORIZONTAL,
      size: 4,
    });
  });

  it('extracts a vertical ship anchor and size', () => {
    const field = createField(10);
    placeShip(field, 7, 3, { x: 4, y: 1, orientation: ORIENTATION.VERTICAL });

    expect(getShipPlacement(field, 7)).toEqual({
      x: 4,
      y: 1,
      orientation: ORIENTATION.VERTICAL,
      size: 3,
    });
  });

  it('extracts a single-cell ship with horizontal orientation', () => {
    const field = createField(10);
    placeShip(field, 1, 1, { x: 5, y: 6, orientation: ORIENTATION.VERTICAL });

    expect(getShipPlacement(field, 1)).toEqual({
      x: 5,
      y: 6,
      orientation: ORIENTATION.HORIZONTAL,
      size: 1,
    });
  });

  it('returns null for a corrupted ship with gaps', () => {
    const field = createField(10);
    field[0].cells[0].ship = 4;
    field[0].cells[2].ship = 4;

    expect(getShipPlacement(field, 4)).toBeNull();
  });

  it('returns null for a diagonal ship', () => {
    const field = createField(10);
    field[0].cells[0].ship = 2;
    field[1].cells[1].ship = 2;

    expect(getShipPlacement(field, 2)).toBeNull();
  });
});
