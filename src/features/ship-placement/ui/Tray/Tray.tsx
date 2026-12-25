import type { IShip } from '@seabattle/game-core';
import type { FC, PointerEvent as ReactPointerEvent } from 'react';

import { ShipRow } from '@/entities/ship';
import { useTranslation, type MessageKey } from '@/shared/i18n';

import { STANDARD_PLACEMENT_FLEET, usePlacementCounts } from '../../model';

type PlacementTrayProps = {
  ships: Map<number, IShip>;
  placedShipIds: Set<number>;
  selectedShipId: number | null;
  onSelectShip: (shipId: number) => void;
  onShipPointerDown: (event: ReactPointerEvent<HTMLElement>, shipId: number) => void;
};

const SHIP_NAME_KEYS: Record<number, MessageKey> = {
  1: 'game.ships.name1',
  2: 'game.ships.name2',
  3: 'game.ships.name3',
  4: 'game.ships.name4',
};

export const Tray: FC<PlacementTrayProps> = ({
  ships,
  placedShipIds,
  selectedShipId,
  onSelectShip,
  onShipPointerDown,
}) => {
  const t = useTranslation();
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
        const nameKey = SHIP_NAME_KEYS[group.size];
        const name = nameKey === undefined ? t('game.ships.nameN', { size: group.size }) : t(nameKey);

        return (
          <ShipRow
            key={group.size}
            name={name}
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
