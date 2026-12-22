import type { Place, Row } from './field.types';

import { ORIENTATION } from './field.constants';

export function placeTo(field: Row[], ship: number, shipSize: number, place: Place): void {
  const { x, y, orientation } = place;
  if (orientation === ORIENTATION.HORIZONTAL) {
    for (let i = x; i < x + shipSize; i++) {
      field[i].cells[y].ship = ship;
    }
  }
  if (orientation === ORIENTATION.VERTICAL) {
    for (let j = y; j < y + shipSize; j++) {
      field[x].cells[j].ship = ship;
    }
  }
}
