import type { IShip, Row } from '@seabattle/game-core';
import type { FC } from 'react';

import { Field } from '@/entities/field';
import { getShipDisplayName, ShipRow } from '@/entities/ship';
import { Typography } from '@/shared/ui';

import { STANDARD_PLACEMENT_FLEET, usePlacementCounts } from '../../model';

type PlacementBodyProps = {
  field: Row[];
  ships: Map<number, IShip>;
  placedShipIds: Set<number>;
  selectedShipId: number | null;
  onSelectShip: (shipId: number) => void;
  onCellClick: (x: number, y: number) => void;
};

export const PlacementBody: FC<PlacementBodyProps> = ({
  field,
  ships,
  placedShipIds,
  selectedShipId,
  onSelectShip,
  onCellClick,
}) => {
  const placedCountBySize = usePlacementCounts(ships, placedShipIds);

  return (
    <div className="placement-screen__body">
      <div className="board placement-screen__board">
        <Field field={field} showShips onCellClick={onCellClick} />
      </div>

      <div className="placement-screen__tray" aria-label="Корабли для расстановки">
        <Typography as="h3" variant="body" weight="semibold" className="placement-screen__tray-title">
          Корабли
        </Typography>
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

            return (
              <ShipRow
                key={group.size}
                name={getShipDisplayName(group.size)}
                size={group.size}
                count={remaining}
                placed={remaining === 0}
                selected={isSelected}
                onClick={
                  availableShip
                    ? () => {
                        onSelectShip(availableShip[0]);
                      }
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
