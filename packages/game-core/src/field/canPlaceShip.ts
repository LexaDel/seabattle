import type { Place, Row } from './field.types';

import { ORIENTATION } from './field.constants';
import { isShipAround } from './isShipAround';

export function canPlaceShip(field: Row[], size: number, place: Place): boolean {
  const { x, y, orientation } = place;
  if (x < 0 || y < 0 || x >= field.length || y >= (field[0]?.cells.length ?? 0)) {
    return false;
  }

  if (orientation === ORIENTATION.HORIZONTAL) {
    if (x + size > field.length) {
      return false;
    }
    for (let i = x; i < x + size; i++) {
      if (isShipAround(field, i, y)) {
        return false;
      }
    }
    return true;
  }

  if (y + size > field[x].cells.length) {
    return false;
  }
  for (let j = y; j < y + size; j++) {
    if (isShipAround(field, x, j)) {
      return false;
    }
  }
  return true;
}
