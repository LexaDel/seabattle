import type { Place, Row } from './field.types';

import { canPlaceShip } from './canPlaceShip';
import { placeTo } from './placeTo';

export function placeShip(field: Row[], ship: number, shipSize: number, place: Place): boolean {
  if (!canPlaceShip(field, shipSize, place)) {
    return false;
  }
  placeTo(field, ship, shipSize, place);
  return true;
}
