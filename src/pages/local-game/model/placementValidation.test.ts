import { canPlaceShip, createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { toGameOrientation } from './toGameOrientation';

describe('placement validation', () => {
  it('allows a valid placement inside the field', () => {
    const field = createField(10);

    expect(
      canPlaceShip(field, 4, { x: 0, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) }),
    ).toBe(true);
  });

  it('rejects placement that goes out of bounds', () => {
    const field = createField(10);

    expect(canPlaceShip(field, 4, { x: 0, y: 7, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) })).toBe(
      false,
    );
    expect(canPlaceShip(field, 3, { x: 8, y: 0, orientation: toGameOrientation(ORIENTATION.VERTICAL) })).toBe(false);
  });

  it('rejects overlapping ships', () => {
    const field = createField(10);
    placeShip(field, 1, 4, { x: 0, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) });

    expect(canPlaceShip(field, 3, { x: 0, y: 1, orientation: toGameOrientation(ORIENTATION.VERTICAL) })).toBe(false);
  });

  it('rejects ships touching diagonally or by side', () => {
    const field = createField(10);
    placeShip(field, 1, 4, { x: 0, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) });

    expect(canPlaceShip(field, 2, { x: 1, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) })).toBe(
      false,
    );
    expect(canPlaceShip(field, 1, { x: 1, y: 4, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) })).toBe(
      false,
    );
  });

  it('allows placement after the adjacent area is free', () => {
    const field = createField(10);
    placeShip(field, 1, 4, { x: 0, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) });

    expect(canPlaceShip(field, 3, { x: 2, y: 0, orientation: toGameOrientation(ORIENTATION.HORIZONTAL) })).toBe(
      true,
    );
  });
});
