import type { Row } from '@seabattle/game-core';

import { getShipPlacement, ORIENTATION } from '@seabattle/game-core';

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

  const placement = getShipPlacement(field, cell.ship);
  if (!placement) {
    return null;
  }

  const isSingle = placement.size === 1;
  const isGameHorizontal = placement.orientation === ORIENTATION.HORIZONTAL;
  const grabIndex = isSingle ? 0 : isGameHorizontal ? x - placement.x : y - placement.y;

  return {
    shipId: cell.ship,
    size: placement.size,
    // The UI board is transposed relative to game-core field coordinates.
    orientation: isSingle || !isGameHorizontal ? ORIENTATION.HORIZONTAL : ORIENTATION.VERTICAL,
    grabIndex,
  };
}
