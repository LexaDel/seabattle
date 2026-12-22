import type { Cell } from '../cell/cell';
import type { ORIENTATION } from './field.constants';

export interface Row {
  x: number;
  cells: Cell[];
}

export interface Place {
  x: number;
  y: number;
  orientation: ORIENTATION;
}
