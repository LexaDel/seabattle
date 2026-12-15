import type { CellModel } from '../../cell';
import type { RowModel } from '../../field';

import { CELL_STATE } from '../../cell';
import { SIZE_FIELD } from '../../field';

function highlight(x: number, y: number, field: RowModel[]): void {
  if (x >= 0 && x < SIZE_FIELD && y >= 0 && y < SIZE_FIELD) {
    field[x].cells[y].highlight = field[x].cells[y].state === CELL_STATE.EMPTY;
  }
}

export function highlightRiskCells(field: RowModel[], cell: CellModel): void {
  if (cell.state === CELL_STATE.HIT) {
    const { x, y } = cell;
    highlight(x + 1, y, field);
    highlight(x - 1, y, field);
    highlight(x, y + 1, field);
    highlight(x, y - 1, field);
  }
}
