import { createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { getPlacedShipInfo } from './getPlacedShipInfo';
import { toGameOrientation } from './toGameOrientation';

function placeVisualShip(
  field: ReturnType<typeof createField>,
  ship: number,
  size: number,
  place: Parameters<typeof placeShip>[3],
): void {
  placeShip(field, ship, size, { ...place, orientation: toGameOrientation(place.orientation) });
}

describe('getPlacedShipInfo', () => {
  it('returns null for an empty cell', () => {
    expect(getPlacedShipInfo(createField(4), 0, 0)).toBeNull();
  });

  it('returns ship info for a horizontal ship with the grabbed segment index', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 2, y: 1, orientation: ORIENTATION.HORIZONTAL });

    expect(getPlacedShipInfo(field, 2, 2)).toEqual({
      shipId: 1,
      size: 3,
      orientation: ORIENTATION.HORIZONTAL,
      grabIndex: 1,
    });
  });

  it('returns ship info for a vertical ship with the grabbed segment index', () => {
    const field = createField(5);
    placeVisualShip(field, 4, 4, { x: 1, y: 3, orientation: ORIENTATION.VERTICAL });

    expect(getPlacedShipInfo(field, 3, 3)).toEqual({
      shipId: 4,
      size: 4,
      orientation: ORIENTATION.VERTICAL,
      grabIndex: 2,
    });
  });

  it('returns ship info for a single-cell ship', () => {
    const field = createField(3);
    placeVisualShip(field, 7, 1, { x: 1, y: 2, orientation: ORIENTATION.HORIZONTAL });

    expect(getPlacedShipInfo(field, 1, 2)).toEqual({
      shipId: 7,
      size: 1,
      orientation: ORIENTATION.HORIZONTAL,
      grabIndex: 0,
    });
  });

  it('returns null for corrupted non-linear ship shape', () => {
    const field = createField(4);
    field[0].cells[0].ship = 1;
    field[1].cells[1].ship = 1;

    expect(getPlacedShipInfo(field, 0, 0)).toBeNull();
  });

  it('returns null for corrupted ship with gaps', () => {
    const field = createField(4);
    field[0].cells[0].ship = 2;
    field[0].cells[2].ship = 2;

    expect(getPlacedShipInfo(field, 0, 0)).toBeNull();
  });
});
