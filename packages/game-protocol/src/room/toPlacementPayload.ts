import type { PreparedPlacement } from '@seabattle/game-core';

import { getShipPlacement } from '@seabattle/game-core';

import type { PlacementPayload, PlacementShipPayload } from './room.schemas';

/**
 * Converts a prepared client placement into the plain protocol payload.
 * Reads only ship ids and their cells from the field; map entries, ship
 * classes and health values are never serialized.
 */
export function toPlacementPayload(roomCode: string, placement: PreparedPlacement): PlacementPayload {
  const ships: PlacementShipPayload[] = [...placement.ships.keys()]
    .toSorted((left, right) => left - right)
    .map((id) => {
      const spot = getShipPlacement(placement.field, id);

      if (!spot) {
        throw new Error(`Ship ${id} is missing or has invalid placement on the field`);
      }

      return {
        id,
        x: spot.x,
        y: spot.y,
        orientation: spot.orientation,
      };
    });

  return { roomCode, ships };
}
