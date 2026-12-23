import type { PreparedPlacement } from '@seabattle/game-core';

import type { PlacementOrientation, PlacementPayload, PlacementShipPayload } from './index';

interface ShipCell {
  x: number;
  y: number;
}

/**
 * Converts a prepared client placement into the plain protocol payload.
 * Reads only ship ids and their cells from the field; map entries, ship
 * classes and health values are never serialized.
 */
export function toPlacementPayload(roomCode: string, placement: PreparedPlacement): PlacementPayload {
  const cellsByShipId = collectShipCells(placement);

  const ships: PlacementShipPayload[] = [...placement.ships.keys()]
    .toSorted((left, right) => left - right)
    .map((id) => extractShipPayload(id, cellsByShipId.get(id)));

  return { roomCode, ships };
}

function collectShipCells(placement: PreparedPlacement): Map<number, ShipCell[]> {
  const cellsByShipId = new Map<number, ShipCell[]>();

  for (const row of placement.field) {
    for (const cell of row.cells) {
      if (cell.ship < 0) {
        continue;
      }

      const cells = cellsByShipId.get(cell.ship) ?? [];
      cells.push({ x: cell.x, y: cell.y });
      cellsByShipId.set(cell.ship, cells);
    }
  }

  return cellsByShipId;
}

function extractShipPayload(id: number, cells: ShipCell[] | undefined): PlacementShipPayload {
  if (!cells || cells.length === 0) {
    throw new Error(`Ship ${id} is not placed on the field`);
  }

  const minX = Math.min(...cells.map((cell) => cell.x));
  const maxX = Math.max(...cells.map((cell) => cell.x));
  const minY = Math.min(...cells.map((cell) => cell.y));
  const maxY = Math.max(...cells.map((cell) => cell.y));
  let orientation: PlacementOrientation;

  if (cells.length === 1) {
    orientation = 'horizontal';
  } else if (minY === maxY && maxX - minX + 1 === cells.length) {
    orientation = 'horizontal';
  } else if (minX === maxX && maxY - minY + 1 === cells.length) {
    orientation = 'vertical';
  } else {
    throw new Error(`Ship ${id} has invalid placement on the field`);
  }

  return {
    id,
    x: minX,
    y: minY,
    orientation,
  };
}
