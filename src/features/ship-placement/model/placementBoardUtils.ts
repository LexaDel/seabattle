import type { LocalizedMessage, MessageKey } from '@/shared/i18n';
import type { Coordinate, Row } from '@seabattle/game-core';
import type { Dispatch, SetStateAction } from 'react';

import { CELL_STATE, ORIENTATION } from '@seabattle/game-core';

export interface PlacementStatusMessage extends LocalizedMessage {
  repeated?: boolean;
}

export type SetPlacementStatusMessage = Dispatch<SetStateAction<PlacementStatusMessage | null>>;

export function createPlacementStatusMessage(
  prev: PlacementStatusMessage | null,
  next: LocalizedMessage,
): PlacementStatusMessage {
  const isSame =
    prev !== null &&
    prev.key === next.key &&
    JSON.stringify(prev.values ?? null) === JSON.stringify(next.values ?? null);

  return {
    ...next,
    repeated: isSame ? !prev.repeated : false,
  };
}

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

export function getOrientationLabel(orientation: ORIENTATION): MessageKey {
  return orientation === ORIENTATION.HORIZONTAL
    ? 'game.placement.orientation.horizontal'
    : 'game.placement.orientation.vertical';
}

export function getOrientationStatus(orientation: ORIENTATION, size?: number): LocalizedMessage {
  return size === undefined
    ? { key: 'game.placement.orientation.status', values: { orientation } }
    : { key: 'game.placement.orientation.statusSize', values: { size, orientation } };
}

export function clampCell(field: Row[], coordinate: Coordinate): Coordinate {
  const rowCount = field.length;
  const columnCount = field[0]?.cells.length ?? 0;

  return {
    x: Math.min(Math.max(coordinate.x, 0), Math.max(rowCount - 1, 0)),
    y: Math.min(Math.max(coordinate.y, 0), Math.max(columnCount - 1, 0)),
  };
}
