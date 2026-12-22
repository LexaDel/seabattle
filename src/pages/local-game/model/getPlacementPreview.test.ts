import { createField, ORIENTATION, placeShip } from '@seabattle/game-core';
import { describe, expect, it } from 'vitest';

import { getPlacementPreview } from './getPlacementPreview';
import { toGameOrientation } from './toGameOrientation';

function placeVisualShip(
  field: ReturnType<typeof createField>,
  ship: number,
  size: number,
  place: Parameters<typeof placeShip>[3],
) {
  return placeShip(field, ship, size, { ...place, orientation: toGameOrientation(place.orientation) });
}

describe('getPlacementPreview', () => {
  it('returns horizontal preview cells and validity', () => {
    const field = createField(4);

    expect(
      getPlacementPreview(field, 3, {
        x: 0,
        y: 1,
        orientation: ORIENTATION.HORIZONTAL,
      }),
    ).toEqual({
      cells: [
        { x: 0, y: 1 },
        { x: 0, y: 2 },
        { x: 0, y: 3 },
      ],
      valid: true,
    });
  });

  it('returns vertical preview cells', () => {
    const field = createField(4);

    expect(
      getPlacementPreview(field, 3, {
        x: 1,
        y: 0,
        orientation: ORIENTATION.VERTICAL,
      }).cells,
    ).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
  });

  it('marks overlapping placement as invalid', () => {
    const field = createField(4);
    placeVisualShip(field, 0, 2, { x: 0, y: 0, orientation: ORIENTATION.HORIZONTAL });

    expect(
      getPlacementPreview(field, 2, {
        x: 0,
        y: 1,
        orientation: ORIENTATION.HORIZONTAL,
      }),
    ).toEqual({
      cells: [
        { x: 0, y: 1 },
        { x: 0, y: 2 },
      ],
      valid: false,
    });
  });

  it('clips cells outside the field and marks placement as invalid', () => {
    const field = createField(4);

    expect(
      getPlacementPreview(field, 4, {
        x: 2,
        y: 2,
        orientation: ORIENTATION.HORIZONTAL,
      }),
    ).toEqual({
      cells: [
        { x: 2, y: 2 },
        { x: 2, y: 3 },
      ],
      valid: false,
    });
  });

  it('marks placement next to an existing ship as invalid', () => {
    const field = createField(4);
    placeVisualShip(field, 0, 1, { x: 0, y: 0, orientation: ORIENTATION.HORIZONTAL });

    expect(
      getPlacementPreview(field, 1, {
        x: 1,
        y: 1,
        orientation: ORIENTATION.HORIZONTAL,
      }).valid,
    ).toBe(false);
  });
});
