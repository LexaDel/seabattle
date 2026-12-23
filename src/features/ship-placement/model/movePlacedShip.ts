import type { Coordinate, Row } from '@seabattle/game-core';

import { CELL_STATE, ORIENTATION, placeShip } from '@seabattle/game-core';

import type { PlacedShipInfo } from './getPlacedShipInfo';
import type { PlacementPreview } from './getPlacementPreview';

import { getPlacementPreview } from './getPlacementPreview';
import { removePlacedShip } from './removePlacedShip';
import { toGameOrientation } from './toGameOrientation';

export interface MovePlacedShipResult {
  anchor: Coordinate;
  field: Row[] | null;
  preview: PlacementPreview;
}

function getAnchor(info: PlacedShipInfo, target: Coordinate, orientation: ORIENTATION): Coordinate {
  return orientation === ORIENTATION.HORIZONTAL
    ? { x: target.x, y: target.y - info.grabIndex }
    : { x: target.x - info.grabIndex, y: target.y };
}

export function movePlacedShip(
  field: Row[],
  info: PlacedShipInfo,
  target: Coordinate,
  orientation: ORIENTATION = info.orientation,
): MovePlacedShipResult {
  const nextField = removePlacedShip(field, info.shipId);
  const anchor = getAnchor(info, target, orientation);
  const preview = getPlacementPreview(nextField, info.size, {
    x: anchor.x,
    y: anchor.y,
    orientation,
  });

  if (!preview.valid) {
    return { anchor, field: null, preview };
  }

  placeShip(nextField, info.shipId, info.size, {
    x: anchor.x,
    y: anchor.y,
    orientation: toGameOrientation(orientation),
  });

  for (const row of nextField) {
    for (const cell of row.cells) {
      if (cell.ship !== -1) {
        cell.state = CELL_STATE.SHIP;
      }
    }
  }

  return { anchor, field: nextField, preview };
}
