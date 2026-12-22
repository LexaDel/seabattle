import type { Row } from '@seabattle/game-core';
import type { FC } from 'react';

import { Field } from '@/entities/field';
import { getShipDisplayName, ShipRow } from '@/entities/ship';
import { Typography } from '@/shared/ui';

import { STANDARD_PLACEMENT_FLEET } from '../../model';

type PlacementBodyProps = {
  field: Row[];
  isFleetPlaced: boolean;
};

export const PlacementBody: FC<PlacementBodyProps> = ({ field, isFleetPlaced }) => (
  <div className="placement-screen__body">
    <div className="board placement-screen__board">
      <Field field={field} showShips />
    </div>

    <div className="placement-screen__tray" aria-label="Корабли для расстановки">
      <Typography as="h3" variant="body" weight="semibold" className="placement-screen__tray-title">
        Корабли
      </Typography>
      <div className="placement-screen__tray-list">
        {STANDARD_PLACEMENT_FLEET.map((group) => (
          <ShipRow
            key={group.size}
            name={getShipDisplayName(group.size)}
            size={group.size}
            count={isFleetPlaced ? 0 : group.count}
            placed={isFleetPlaced}
          />
        ))}
      </div>
    </div>
  </div>
);
