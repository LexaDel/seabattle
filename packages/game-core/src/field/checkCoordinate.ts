import type { Coordinate } from '../cell/cell';
import type { Row } from './field.types';

import { CELL_STATE } from '../cell/cell';
import { SIZE_FIELD } from './field.constants';

export function checkCoordinate(field: Row[], coordinate: Coordinate) {
  const { x, y } = coordinate;
  if (x > SIZE_FIELD - 1 || y > SIZE_FIELD - 1 || x < 0 || y < 0) {
    return false;
  }

  return field[x].cells[y].state === CELL_STATE.EMPTY;
}
