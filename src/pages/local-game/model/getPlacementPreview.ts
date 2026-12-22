import type { Coordinate, Place, Row } from '@seabattle/game-core';

import { canPlaceShip, ORIENTATION } from '@seabattle/game-core';

import { toGameOrientation } from './toGameOrientation';

export interface PlacementPreview {
  cells: Coordinate[];
  valid: boolean;
}

function isInsideField(field: Row[], x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < field.length && y < (field[0]?.cells.length ?? 0);
}

export function getPlacementPreview(field: Row[], size: number, place: Place): PlacementPreview {
  const cells: Coordinate[] = [];
  const isHorizontal = place.orientation === ORIENTATION.HORIZONTAL;

  for (let index = 0; index < size; index++) {
    const x = isHorizontal ? place.x : place.x + index;
    const y = isHorizontal ? place.y + index : place.y;

    if (isInsideField(field, x, y)) {
      cells.push({ x, y });
    }
  }

  return {
    cells,
    valid: canPlaceShip(field, size, {
      ...place,
      orientation: toGameOrientation(place.orientation),
    }),
  };
}
