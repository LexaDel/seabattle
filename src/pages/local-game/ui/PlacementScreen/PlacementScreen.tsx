import type { IShip, Row } from '@seabattle/game-core';
import type { FC } from 'react';

import { Card, PageHeader } from '@/shared/ui';
import {
  CELL_STATE,
  createField,
  createShips,
  fillRandom,
  listOfShip,
  ORIENTATION,
  placeShip,
  SIZE_FIELD,
} from '@seabattle/game-core';
import { useState } from 'react';

import { PlacementActions } from './PlacementActions';
import { PlacementBody } from './PlacementBody';
import { PlacementPanel } from './PlacementPanel';

import './PlacementScreen.scss';

interface PlacementScreenProps {
  players: string[];
  onPlayersChange: (players: string[]) => void;
  onReady: () => void;
}

function cloneField(field: Row[]): Row[] {
  return field.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => ({ ...cell })),
  }));
}

function markShipCells(field: Row[]): Row[] {
  for (const row of field) {
    for (const cell of row.cells) {
      if (cell.ship !== -1) {
        cell.state = CELL_STATE.SHIP;
      }
    }
  }
  return field;
}

export const PlacementScreen: FC<PlacementScreenProps> = ({ players, onPlayersChange, onReady }) => {
  const [field, setField] = useState(() => markShipCells(createField(SIZE_FIELD)));
  const [ships, setShips] = useState<Map<number, IShip>>(() => createShips(listOfShip));
  const [placedShipIds, setPlacedShipIds] = useState<Set<number>>(new Set());
  const [selectedShipId, setSelectedShipId] = useState<number | null>(null);
  const [orientation, setOrientation] = useState<ORIENTATION>(ORIENTATION.HORIZONTAL);

  const handleNameChange = (index: number, value: string) => {
    const nextPlayers = [...players];
    nextPlayers[index] = value;
    onPlayersChange(nextPlayers);
  };

  const handleAutoPlace = () => {
    const nextField = createField(SIZE_FIELD);
    const nextShips = createShips(listOfShip);
    fillRandom(nextField, nextShips);
    markShipCells(nextField);
    setField(nextField);
    setShips(nextShips);
    setPlacedShipIds(new Set(nextShips.keys()));
    setSelectedShipId(null);
  };

  const handleClear = () => {
    setField(createField(SIZE_FIELD));
    setShips(createShips(listOfShip));
    setPlacedShipIds(new Set());
    setSelectedShipId(null);
  };

  const handleToggleOrientation = () => {
    setOrientation((current) => (current === ORIENTATION.HORIZONTAL ? ORIENTATION.VERTICAL : ORIENTATION.HORIZONTAL));
  };

  const handleSelectShip = (shipId: number) => {
    setSelectedShipId((current) => (current === shipId ? null : shipId));
  };

  const handleCellClick = (x: number, y: number) => {
    if (selectedShipId === null) {
      return;
    }

    const selectedShip = ships.get(selectedShipId);
    if (!selectedShip || placedShipIds.has(selectedShipId)) {
      return;
    }

    const nextField = cloneField(field);
    const placed = placeShip(nextField, selectedShipId, selectedShip.getSize(), { x, y, orientation });
    if (!placed) {
      return;
    }

    markShipCells(nextField);
    setField(nextField);

    const nextPlaced = new Set(placedShipIds);
    nextPlaced.add(selectedShipId);
    setPlacedShipIds(nextPlaced);

    const nextAvailable = [...ships.entries()].find(
      ([id, ship]) => ship.getSize() === selectedShip.getSize() && !nextPlaced.has(id),
    );
    setSelectedShipId(nextAvailable ? nextAvailable[0] : null);
  };

  return (
    <div className="placement-screen">
      <PageHeader title="Расстановка кораблей" subtitle="Расставьте корабли на поле" />
      <Card className="placement-screen__panel">
        <PlacementPanel players={players} onNameChange={handleNameChange} />
        <PlacementBody
          field={field}
          ships={ships}
          placedShipIds={placedShipIds}
          selectedShipId={selectedShipId}
          onSelectShip={handleSelectShip}
          onCellClick={handleCellClick}
        />
        <PlacementActions
          orientation={orientation}
          onAutoPlace={handleAutoPlace}
          onClear={handleClear}
          onToggleOrientation={handleToggleOrientation}
          onReady={onReady}
        />
      </Card>
    </div>
  );
};
