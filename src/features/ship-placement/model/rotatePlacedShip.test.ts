import { createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { rotatePlacedShip } from './rotatePlacedShip';
import { toGameOrientation } from './toGameOrientation';

function placeVisualShip(
  field: ReturnType<typeof createField>,
  ship: number,
  size: number,
  place: Parameters<typeof placeShip>[3],
): void {
  placeShip(field, ship, size, { ...place, orientation: toGameOrientation(place.orientation) });
}

describe('rotatePlacedShip', () => {
  it('returns null for an empty cell', () => {
    expect(rotatePlacedShip(createField(4), 0, 0)).toBeNull();
  });

  it('does not rotate a single-cell ship', () => {
    const field = createField(4);
    placeVisualShip(field, 0, 1, { x: 1, y: 1, orientation: ORIENTATION.HORIZONTAL });

    expect(rotatePlacedShip(field, 1, 1)).toBeNull();
  });

  it('rotates a horizontal ship around its start cell', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 2, y: 1, orientation: ORIENTATION.HORIZONTAL });

    const next = rotatePlacedShip(field, 2, 1);

    expect(next?.[2].cells[1].ship).toBe(1);
    expect(next?.[3].cells[1].ship).toBe(1);
    expect(next?.[4].cells[1].ship).toBe(1);
    expect(next?.[2].cells[2].ship).toBe(-1);
  });

  it('rotates a horizontal ship around its middle cell', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 2, y: 1, orientation: ORIENTATION.HORIZONTAL });

    const next = rotatePlacedShip(field, 2, 2);

    expect(next?.[1].cells[2].ship).toBe(1);
    expect(next?.[2].cells[2].ship).toBe(1);
    expect(next?.[3].cells[2].ship).toBe(1);
    expect(next?.[2].cells[1].ship).toBe(-1);
  });

  it('rotates a horizontal ship around its end cell', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 2, y: 1, orientation: ORIENTATION.HORIZONTAL });

    const next = rotatePlacedShip(field, 2, 3);

    expect(next?.[0].cells[3].ship).toBe(1);
    expect(next?.[1].cells[3].ship).toBe(1);
    expect(next?.[2].cells[3].ship).toBe(1);
    expect(next?.[2].cells[2].ship).toBe(-1);
  });

  it('rotates a vertical ship around its middle cell', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 1, y: 2, orientation: ORIENTATION.VERTICAL });

    const next = rotatePlacedShip(field, 2, 2);

    expect(next?.[2].cells[1].ship).toBe(1);
    expect(next?.[2].cells[2].ship).toBe(1);
    expect(next?.[2].cells[3].ship).toBe(1);
    expect(next?.[1].cells[2].ship).toBe(-1);
    expect(next?.[3].cells[2].ship).toBe(-1);
  });

  it('returns null when rotation would go out of bounds', () => {
    const field = createField(4);
    placeVisualShip(field, 1, 4, { x: 0, y: 0, orientation: ORIENTATION.HORIZONTAL });

    expect(rotatePlacedShip(field, 0, 3)).toBeNull();
  });

  it('returns null when rotation overlaps another ship', () => {
    const field = createField(5);
    placeVisualShip(field, 1, 3, { x: 2, y: 1, orientation: ORIENTATION.HORIZONTAL });
    field[3].cells[2].ship = 9;

    expect(rotatePlacedShip(field, 2, 2)).toBeNull();
  });
});
