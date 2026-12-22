import type { Cell } from '../cell/cell';
import type { Row } from './field.types';

import { CELL_STATE } from '../cell/cell';

function createCell({ x = 0, y = 0, state = CELL_STATE.EMPTY, ship = -1, highlight = false } = {}): Cell {
  return { x, y, state, ship, highlight };
}

export function createField(size: number): Row[] {
  return Array.from({ length: size }, (_, x) => ({
    x,
    cells: Array.from({ length: size }, (_y, y) => createCell({ x, y })),
  }));
}
