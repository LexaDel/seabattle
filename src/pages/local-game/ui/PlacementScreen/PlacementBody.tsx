import type { IShip, Row } from '@seabattle/game-core';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { FocusEvent as ReactFocusEvent } from 'react';
import type { FC, KeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';

import { Field } from '@/entities/field';
import { getShipDisplayName, ShipRow } from '@/entities/ship';
import { Typography } from '@/shared/ui';

import type { PlacementPreview } from '../../model';

import { STANDARD_PLACEMENT_FLEET, usePlacementCounts } from '../../model';

import './PlacementBody.scss';

type PlacementBodyProps = {
  field: Row[];
  ships: Map<number, IShip>;
  placedShipIds: Set<number>;
  selectedShipId: number | null;
  preview?: PlacementPreview;
  statusMessage: string;
  boardRef: RefObject<HTMLDivElement | null>;
  trayRef: RefObject<HTMLDivElement | null>;
  onBoardBlur: (event: ReactFocusEvent<HTMLDivElement>) => void;
  onBoardKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onTrayKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onSkipLink: () => void;
  onSkipLinkKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => void;
  onSelectShip: (shipId: number) => void;
  onCellHover: (x: number, y: number) => void;
  onCellClick: (x: number, y: number) => void;
  onCellPointerDown: (event: ReactPointerEvent<HTMLElement>, x: number, y: number) => void;
  onShipPointerDown: (event: ReactPointerEvent<HTMLElement>, shipId: number) => void;
};

export const PlacementBody: FC<PlacementBodyProps> = ({
  field,
  ships,
  placedShipIds,
  selectedShipId,
  preview,
  statusMessage,
  boardRef,
  trayRef,
  onBoardBlur,
  onBoardKeyDown,
  onTrayKeyDown,
  onSkipLink,
  onSkipLinkKeyDown,
  onSelectShip,
  onCellHover,
  onCellClick,
  onCellPointerDown,
  onShipPointerDown,
}) => {
  const placedCountBySize = usePlacementCounts(ships, placedShipIds);

  const handleSkipToTray = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onSkipLink();
  };

  return (
    <div className="placement-screen__body">
      <a
        className="placement-screen__skip-link"
        href="#placement-tray"
        onClick={handleSkipToTray}
        onKeyDown={onSkipLinkKeyDown}
      >
        Перейти к расстановке кораблей
      </a>
      <div
        className="board placement-screen__board"
        ref={boardRef}
        role="application"
        aria-label="Поле для расстановки кораблей"
        aria-describedby="placement-hint"
        onBlur={onBoardBlur}
        onKeyDown={onBoardKeyDown}
      >
        <Field
          field={field}
          showShips
          preview={preview}
          onCellHover={onCellHover}
          onCellClick={onCellClick}
          onCellPointerDown={onCellPointerDown}
        />
      </div>

      <div
        className="placement-screen__tray"
        id="placement-tray"
        ref={trayRef}
        tabIndex={-1}
        aria-label="Корабли для расстановки"
        onKeyDown={onTrayKeyDown}
      >
        <Typography as="h3" variant="body" weight="semibold" className="placement-screen__tray-title">
          Корабли
        </Typography>
        <Typography
          as="p"
          id="placement-hint"
          variant="small"
          color="secondary"
          className="placement-screen__tray-hint"
        >
          Нажмите на корабль, затем на поле. Повторный клик по выбранному или размещённому кораблю — поворот.
          Размещённый корабль можно перетащить мышью или убрать, перетащив за пределы поля. С клавиатуры: стрелки на
          размещённом корабле — перемещение, Enter — поставить, Delete — убрать, Esc — отменить.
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
      </div>
      <p className="placement-screen__sr-only" role="status" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </p>
    </div>
  );
};
