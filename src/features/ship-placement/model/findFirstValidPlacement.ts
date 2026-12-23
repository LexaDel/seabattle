import type { Coordinate, Row } from '@seabattle/game-core';
import type { ORIENTATION } from '@seabattle/game-core';

import { canPlaceShip } from '@seabattle/game-core';

import { toGameOrientation } from './toGameOrientation';

export function findFirstValidPlacement(field: Row[], size: number, orientation: ORIENTATION): Coordinate | null {
  const columnCount = field[0]?.cells.length ?? 0;
  const gameOrientation = toGameOrientation(orientation);

  for (let x = 0; x < field.length; x++) {
    for (let y = 0; y < columnCount; y++) {
      if (canPlaceShip(field, size, { x, y, orientation: gameOrientation })) {
        return { x, y };
      }
    }
  }

  return null;
}
