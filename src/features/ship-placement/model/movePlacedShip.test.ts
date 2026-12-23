import { createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { getPlacedShipInfo } from './getPlacedShipInfo';
import { movePlacedShip } from './movePlacedShip';
import { toGameOrientation } from './toGameOrientation';

function placeVisualShip(
  field: ReturnType<typeof createField>,
  ship: number,
  size: number,
  place: Parameters<typeof placeShip>[3],
): void {
  placeShip(field, ship, size, { ...place, orientation: toGameOrientation(place.orientation) });
}

describe('movePlacedShip', () => {
  it('moves a ship keeping the grabbed segment under the target cell', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 0, y: 0, orientation: ORIENTATION.HORIZONTAL });
    const info = getPlacedShipInfo(field, 0, 1)!;

    const result = movePlacedShip(field, info, { x: 3, y: 3 });

    expect(result.preview.valid).toBe(true);
    expect(result.anchor).toEqual({ x: 3, y: 2 });
    expect(result.field?.[3].cells[2].ship).toBe(1);
    expect(result.field?.[3].cells[3].ship).toBe(1);
    expect(result.field?.[3].cells[4].ship).toBe(1);
    expect(result.field?.[0].cells[1].ship).toBe(-1);
  });

  it('moves a vertical ship preserving its orientation', () => {
    const field = createField(5);
    placeVisualShip(field, 2, 3, { x: 1, y: 0, orientation: ORIENTATION.VERTICAL });
    const info = getPlacedShipInfo(field, 1, 0)!;

    const result = movePlacedShip(field, info, { x: 2, y: 3 });

    expect(result.preview.valid).toBe(true);
    expect(result.field?.[2].cells[3].ship).toBe(2);
    expect(result.field?.[3].cells[3].ship).toBe(2);
    expect(result.field?.[4].cells[3].ship).toBe(2);
  });

  it('rotates the ship to the requested orientation during a move', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 0, y: 0, orientation: ORIENTATION.HORIZONTAL });
    const info = getPlacedShipInfo(field, 0, 1)!;

    const result = movePlacedShip(field, info, { x: 2, y: 2 }, ORIENTATION.VERTICAL);

    expect(result.preview.valid).toBe(true);
    expect(result.anchor).toEqual({ x: 1, y: 2 });
    expect(result.field?.[1].cells[2].ship).toBe(1);
    expect(result.field?.[2].cells[2].ship).toBe(1);
    expect(result.field?.[3].cells[2].ship).toBe(1);
    expect(result.field?.[0].cells[0].ship).toBe(-1);
  });

  it('returns null field and invalid preview when moving out of bounds', () => {
    const field = createField(4);
    placeVisualShip(field, 1, 4, { x: 0, y: 0, orientation: ORIENTATION.HORIZONTAL });
    const info = getPlacedShipInfo(field, 0, 3)!;

    const result = movePlacedShip(field, info, { x: 2, y: 0 });

    expect(result.preview.valid).toBe(false);
    expect(result.field).toBeNull();
  });

  it('returns null field and invalid preview when overlapping another ship', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 2, { x: 0, y: 0, orientation: ORIENTATION.HORIZONTAL });
    placeVisualShip(field, 2, 2, { x: 3, y: 3, orientation: ORIENTATION.HORIZONTAL });
    const info = getPlacedShipInfo(field, 0, 0)!;

    const result = movePlacedShip(field, info, { x: 3, y: 3 });

    expect(result.preview.valid).toBe(false);
    expect(result.field).toBeNull();
  });
});
