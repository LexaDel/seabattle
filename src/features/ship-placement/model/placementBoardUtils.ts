import type { Coordinate, Row } from '@seabattle/game-core';

import { CELL_STATE, ORIENTATION } from '@seabattle/game-core';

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

export function getOrientationLabel(orientation: ORIENTATION): string {
  return orientation === ORIENTATION.HORIZONTAL ? 'горизонтально' : 'вертикально';
}

export function getOrientationStatus(orientation: ORIENTATION, size?: number): string {
  const label = getOrientationLabel(orientation);
  return size === undefined ? `Ориентация: ${label}` : `Ориентация ${size}-палубного корабля: ${label}`;
}

export function clampCell(field: Row[], coordinate: Coordinate): Coordinate {
  const rowCount = field.length;
  const columnCount = field[0]?.cells.length ?? 0;

  return {
    x: Math.min(Math.max(coordinate.x, 0), Math.max(rowCount - 1, 0)),
    y: Math.min(Math.max(coordinate.y, 0), Math.max(columnCount - 1, 0)),
  };
}
