import type { Coordinate, Row } from '@seabattle/game-core';

import { CELL_STATE, ORIENTATION } from '@seabattle/game-core';

type Translate = (key: string, values?: Record<string, string | number>) => string;

export function cloneField(field: Row[]): Row[] {
  return field.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => ({ ...cell })),
  }));
}

export function markShipCells(field: Row[]): Row[] {
  for (const row of field) {
    for (const cell of row.cells) {
      if (cell.ship !== -1) {
        cell.state = CELL_STATE.SHIP;
      }
    }
  }
  return field;
}

export function toggleOrientationValue(orientation: ORIENTATION): ORIENTATION {
  return orientation === ORIENTATION.HORIZONTAL ? ORIENTATION.VERTICAL : ORIENTATION.HORIZONTAL;
}

export function getOrientationLabel(orientation: ORIENTATION, t: Translate): string {
  return orientation === ORIENTATION.HORIZONTAL
    ? t('game.placement.orientation.horizontal')
    : t('game.placement.orientation.vertical');
}

export function getOrientationStatus(orientation: ORIENTATION, t: Translate, size?: number): string {
  const label = getOrientationLabel(orientation, t);
  return size === undefined
    ? t('game.placement.orientation.status', { label })
    : t('game.placement.orientation.statusSize', { size, label });
}

export function clampCell(field: Row[], coordinate: Coordinate): Coordinate {
  const rowCount = field.length;
  const columnCount = field[0]?.cells.length ?? 0;

  return {
    x: Math.min(Math.max(coordinate.x, 0), Math.max(rowCount - 1, 0)),
    y: Math.min(Math.max(coordinate.y, 0), Math.max(columnCount - 1, 0)),
  };
}
