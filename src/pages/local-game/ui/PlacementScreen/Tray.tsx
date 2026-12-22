import type { IShip } from '@seabattle/game-core';
import type { FC, PointerEvent as ReactPointerEvent } from 'react';

import { getShipDisplayName, ShipRow } from '@/entities/ship';

import { STANDARD_PLACEMENT_FLEET, usePlacementCounts } from '../../model';

type PlacementTrayProps = {
  ships: Map<number, IShip>;
  placedShipIds: Set<number>;
  selectedShipId: number | null;
  onSelectShip: (shipId: number) => void;
  onShipPointerDown: (event: ReactPointerEvent<HTMLElement>, shipId: number) => void;
};

export const Tray: FC<PlacementTrayProps> = ({
  ships,
  placedShipIds,
  selectedShipId,
  onSelectShip,
  onShipPointerDown,
}) => {
  const placedCountBySize = usePlacementCounts(ships, placedShipIds);

  return (
    <div className="placement-screen__tray-list">
      {STANDARD_PLACEMENT_FLEET.map((group) => {
        const placedCount = placedCountBySize.get(group.size) ?? 0;
        const remaining = group.count - placedCount;
        const availableShip = [...ships.entries()].find(
          ([id, ship]) => ship.getSize() === group.size && !placedShipIds.has(id),
        );
        const selectedShip = selectedShipId === null ? undefined : ships.get(selectedShipId);
        const isSelected =
          selectedShipId !== null && selectedShip?.getSize() === group.size && !placedShipIds.has(selectedShipId);
        const shipId = isSelected ? selectedShipId : availableShip?.[0];

        return (
          <ShipRow
            key={group.size}
            name={getShipDisplayName(group.size)}
            size={group.size}
            count={remaining}
            placed={remaining === 0}
            selected={isSelected}
            onClick={shipId === undefined ? undefined : () => onSelectShip(shipId)}
            onPointerDown={shipId === undefined ? undefined : (event) => onShipPointerDown(event, shipId)}
          />
        );
      })}
    </div>
  );
};
