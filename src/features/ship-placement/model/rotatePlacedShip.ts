import type { Row } from '@seabattle/game-core';

import { CELL_STATE, getShipPlacement, ORIENTATION, placeShip } from '@seabattle/game-core';

/**
 * Rotates a placed ship around the clicked cell. The clicked cell keeps its
 * position, which makes rotation predictable for long ships near field edges.
 * Returns the next field or `null` when the cell has no rotatable ship or the
 * new position is invalid.
 */
export function rotatePlacedShip(field: Row[], x: number, y: number): Row[] | null {
  const cell = field[x]?.cells[y];
  if (!cell || cell.ship < 0) {
    return null;
  }

  const shipId = cell.ship;
  const placement = getShipPlacement(field, shipId);
  if (!placement || placement.size <= 1) {
    return null;
  }

  const isGameHorizontal = placement.orientation === ORIENTATION.HORIZONTAL;
  const index = isGameHorizontal ? x - placement.x : y - placement.y;
  const nextOrientation = isGameHorizontal ? ORIENTATION.VERTICAL : ORIENTATION.HORIZONTAL;
  const anchor = nextOrientation === ORIENTATION.HORIZONTAL ? { x: x - index, y } : { x, y: y - index };
  const nextField = field.map((row) => ({
    ...row,
    cells: row.cells.map((item) => ({ ...item })),
  }));

  for (const row of nextField) {
    for (const item of row.cells) {
      if (item.ship === shipId) {
        item.ship = -1;
        item.state = CELL_STATE.EMPTY;
      }
    }
  }

  const placed = placeShip(nextField, shipId, placement.size, {
    x: anchor.x,
    y: anchor.y,
    orientation: nextOrientation,
  });

  if (!placed) {
    return null;
  }

  for (const row of nextField) {
    for (const item of row.cells) {
      if (item.ship !== -1) {
        item.state = CELL_STATE.SHIP;
      }
    }
  }

  return nextField;
}
