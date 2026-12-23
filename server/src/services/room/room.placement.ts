import type { PreparedPlacement } from '@seabattle/game-core';
import type { PlacementPayload } from '@seabattle/game-protocol';

import { createField, createShips, listOfShip, ORIENTATION, placeShip, SIZE_FIELD } from '@seabattle/game-core';

import { ApiError } from '../../utils/ApiError.js';

export function toPreparedPlacement(payload: PlacementPayload): PreparedPlacement {
  const field = createField(SIZE_FIELD);
  const ships = createShips(listOfShip);

  if (payload.ships.length !== ships.size) {
    throw new ApiError(`Fleet must contain exactly ${ships.size} ships`, 400);
  }

  const seenIds = new Set<number>();

  for (const shipPayload of payload.ships) {
    const { id, x, y, orientation } = shipPayload;
    const ship = ships.get(id);

    if (!ship) {
      throw new ApiError(`Unknown ship id: ${id}`, 400);
    }

    if (seenIds.has(id)) {
      throw new ApiError(`Duplicate ship id: ${id}`, 400);
    }

    seenIds.add(id);

    if (orientation !== 'horizontal' && orientation !== 'vertical') {
      throw new ApiError('Ship orientation must be horizontal or vertical', 400);
    }

    const placed = placeShip(field, id, ship.getSize(), {
      x,
      y,
      orientation: orientation === 'horizontal' ? ORIENTATION.HORIZONTAL : ORIENTATION.VERTICAL,
    });

    if (!placed) {
      throw new ApiError(`Invalid placement for ship ${id}`, 400);
    }
  }

  return { field, ships };
}
