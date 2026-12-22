import type { Row } from '@seabattle/game-core';

import { CELL_STATE } from '@seabattle/game-core';

export function removePlacedShip(field: Row[], shipId: number): Row[] {
  return field.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => {
      if (cell.ship !== shipId) {
        return { ...cell };
      }

      return { ...cell, ship: -1, state: CELL_STATE.EMPTY };
    }),
  }));
}
