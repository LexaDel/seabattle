import type { Coordinate, Row } from '@seabattle/game-core';

import { ORIENTATION } from '@seabattle/game-core';

export interface PlacedShipInfo {
  shipId: number;
  size: number;
  orientation: ORIENTATION;
  grabIndex: number;
}

export function getPlacedShipInfo(field: Row[], x: number, y: number): PlacedShipInfo | null {
  const cell = field[x]?.cells[y];
  if (!cell || cell.ship < 0) {
    return null;
  }

  const cells: Coordinate[] = [];
  for (const row of field) {
    for (const item of row.cells) {
      if (item.ship === cell.ship) {
        cells.push({ x: item.x, y: item.y });
      }
    }
  }

  if (cells.length === 0) {
    return null;
  }

  if (cells.length === 1) {
    return { shipId: cell.ship, size: 1, orientation: ORIENTATION.HORIZONTAL, grabIndex: 0 };
  }

  const minX = Math.min(...cells.map((item) => item.x));
  const maxX = Math.max(...cells.map((item) => item.x));
  const minY = Math.min(...cells.map((item) => item.y));
  const maxY = Math.max(...cells.map((item) => item.y));
  const horizontal = maxY > minY && maxX === minX;
  const vertical = maxX > minX && maxY === minY;

  if (!horizontal && !vertical) {
    return null;
  }

  const length = horizontal ? maxY - minY + 1 : maxX - minX + 1;
  if (cells.length !== length) {
    return null;
  }

  return {
    shipId: cell.ship,
    size: cells.length,
    orientation: horizontal ? ORIENTATION.HORIZONTAL : ORIENTATION.VERTICAL,
    grabIndex: horizontal ? y - minY : x - minX,
  };
}
