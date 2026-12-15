import type { CellModel } from '../../cell';

export interface Row {
  x: number;
  cells: CellModel[];
}

export const enum ORIENTATION {
  VERTICAL = 'vertical',
  HORIZONTAL = 'horizontal',
}
