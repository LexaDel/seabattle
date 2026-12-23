import type { Coordinate } from '../cell/cell';
import type { Place, Row } from './field.types';

import { ORIENTATION } from './field.constants';

export interface ShipPlacement extends Place {
  size: number;
}

export function getShipPlacement(field: Row[], shipId: number): ShipPlacement | null {
  const cells: Coordinate[] = [];

  for (const row of field) {
    for (const cell of row.cells) {
      if (cell.ship === shipId) {
        cells.push({ x: cell.x, y: cell.y });
      }
    }
  }

  if (cells.length === 0) {
    return null;
  }

  if (cells.length === 1) {
    const [cell] = cells;

    return {
      x: cell.x,
      y: cell.y,
      orientation: ORIENTATION.HORIZONTAL,
      size: 1,
    };
  }

  const minX = Math.min(...cells.map((cell) => cell.x));
  const maxX = Math.max(...cells.map((cell) => cell.x));
  const minY = Math.min(...cells.map((cell) => cell.y));
  const maxY = Math.max(...cells.map((cell) => cell.y));

  if (maxY === minY && maxX - minX + 1 === cells.length) {
    return {
      x: minX,
      y: minY,
      orientation: ORIENTATION.HORIZONTAL,
      size: cells.length,
    };
  }

  if (minX === maxX && maxY - minY + 1 === cells.length) {
    return {
      x: minX,
      y: minY,
      orientation: ORIENTATION.VERTICAL,
      size: cells.length,
    };
  }

  return null;
}
