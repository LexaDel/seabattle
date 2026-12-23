import type { IShip } from '@seabattle/game-core';

import { useMemo } from 'react';

export function usePlacementCounts(ships: Map<number, IShip>, placedShipIds: Set<number>): Map<number, number> {
  return useMemo(() => {
    const placedCountBySize = new Map<number, number>();

    for (const [id, ship] of ships) {
      if (placedShipIds.has(id)) {
        const size = ship.getSize();
        placedCountBySize.set(size, (placedCountBySize.get(size) ?? 0) + 1);
      }
    }

    return placedCountBySize;
  }, [ships, placedShipIds]);
}
