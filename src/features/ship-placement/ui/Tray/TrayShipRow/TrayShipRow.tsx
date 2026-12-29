import type { FC, PointerEvent as ReactPointerEvent } from 'react';

import { ShipRow } from '@/entities/ship';

export interface TrayShipRowProps {
  shipId: number | undefined;
  name: string;
  size: number;
  count: number;
  placed: boolean;
  selected: boolean;
  onSelectShip: (shipId: number) => void;
  onShipPointerDown: (event: ReactPointerEvent<HTMLElement>, shipId: number) => void;
}

export const TrayShipRow: FC<TrayShipRowProps> = ({
  shipId,
  name,
  size,
  count,
  placed,
  selected,
  onSelectShip,
  onShipPointerDown,
}) => {
  const handleClick = () => {
    if (shipId !== undefined) {
      onSelectShip(shipId);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (shipId !== undefined) {
      onShipPointerDown(event, shipId);
    }
  };

  return (
    <ShipRow
      name={name}
      size={size}
      count={count}
      placed={placed}
      selected={selected}
      onClick={shipId === undefined ? undefined : handleClick}
      onPointerDown={shipId === undefined ? undefined : handlePointerDown}
    />
  );
};
