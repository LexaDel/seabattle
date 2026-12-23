import { createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { findFirstValidPlacement } from './findFirstValidPlacement';
import { toGameOrientation } from './toGameOrientation';

describe('findFirstValidPlacement', () => {
  it('returns the first valid cell from the top-left corner', () => {
    const field = createField(4);

    expect(findFirstValidPlacement(field, 3, ORIENTATION.HORIZONTAL)).toEqual({ x: 0, y: 0 });
    expect(findFirstValidPlacement(field, 3, ORIENTATION.VERTICAL)).toEqual({ x: 0, y: 0 });
  });

  it('skips occupied cells and their neighbours', () => {
    const field = createField(4);
    placeShip(field, 0, 2, {
      x: 0,
      y: 0,
      orientation: toGameOrientation(ORIENTATION.HORIZONTAL),
    });

    expect(findFirstValidPlacement(field, 2, ORIENTATION.HORIZONTAL)).toEqual({ x: 2, y: 0 });
  });

  it('returns null when no valid placement exists', () => {
    const field = createField(2);

    expect(findFirstValidPlacement(field, 3, ORIENTATION.HORIZONTAL)).toBeNull();
    expect(findFirstValidPlacement(field, 3, ORIENTATION.VERTICAL)).toBeNull();
  });
});
