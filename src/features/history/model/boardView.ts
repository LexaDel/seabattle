import type { CellView } from '@/entities/cell';
import type { RowView } from '@/entities/field';

import type { BoardView } from './types';

const EMPTY_SHIP_ID = -1;

export interface BoardSummary {
  hits: number;
  misses: number;
  sunk: number;
}

export function boardViewToRows(board: BoardView): RowView[] {
  const cellByCoord = new Map<string, BoardView['cells'][number]>();

  for (const cell of board.cells) {
    cellByCoord.set(`${cell.x}:${cell.y}`, cell);
  }

  return Array.from({ length: board.fieldSize }, (_row, x) => ({
    x,
    cells: Array.from({ length: board.fieldSize }, (_column, y): CellView => {
      const cell = cellByCoord.get(`${x}:${y}`);

      if (cell === undefined) {
        return { x, y, state: 'empty', ship: EMPTY_SHIP_ID, highlight: false };
      }

      const ship = cell.shipId ?? EMPTY_SHIP_ID;
      const state = cell.state === 'empty' && ship >= 0 ? 'ship' : cell.state;

      return { x, y, state, ship, highlight: false };
    }),
  }));
}

export function getBoardSummary(board: BoardView): BoardSummary {
  const summary: BoardSummary = { hits: 0, misses: 0, sunk: 0 };

  for (const cell of board.cells) {
    if (cell.state === 'hit') {
      summary.hits += 1;
    } else if (cell.state === 'miss' && cell.auto !== true) {
      summary.misses += 1;
    } else if (cell.state === 'sunk') {
      summary.sunk += 1;
    }
  }

  return summary;
}
