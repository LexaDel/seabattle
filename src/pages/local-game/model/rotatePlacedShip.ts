import type { Coordinate, Row } from '@seabattle/game-core';

import { CELL_STATE, ORIENTATION, placeShip } from '@seabattle/game-core';

import { toGameOrientation } from './toGameOrientation';

function collectShipCells(field: Row[], shipId: number): Coordinate[] {
  const cells: Coordinate[] = [];

  for (const row of field) {
    for (const cell of row.cells) {
      if (cell.ship === shipId) {
        cells.push({ x: cell.x, y: cell.y });
      }
    }
  }

  return cells;
}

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
  const shipCells = collectShipCells(field, shipId);
  if (shipCells.length <= 1) {
    return null;
  }

  const minX = Math.min(...shipCells.map((item) => item.x));
  const maxX = Math.max(...shipCells.map((item) => item.x));
  const minY = Math.min(...shipCells.map((item) => item.y));
  const maxY = Math.max(...shipCells.map((item) => item.y));
  const isHorizontal = maxY > minY && maxX === minX;
  const isVertical = maxX > minX && maxY === minY;

  if (!isHorizontal && !isVertical) {
    return null;
  }

  const index = isHorizontal ? y - minY : x - minX;
  const orientation = isHorizontal ? ORIENTATION.VERTICAL : ORIENTATION.HORIZONTAL;
  const anchor = isHorizontal ? { x: x - index, y } : { x, y: y - index };
  const nextField = field.map((row) => ({
    ...row,
    cells: row.cells.map((item) => ({ ...item })),
  }));

  for (const item of shipCells) {
    nextField[item.x].cells[item.y].ship = -1;
    nextField[item.x].cells[item.y].state = CELL_STATE.EMPTY;
  }

  const placed = placeShip(nextField, shipId, shipCells.length, {
    x: anchor.x,
    y: anchor.y,
    orientation: toGameOrientation(orientation),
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
