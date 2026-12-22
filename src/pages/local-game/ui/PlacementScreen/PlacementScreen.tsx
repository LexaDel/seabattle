import type { FC } from 'react';

import { Card, PageHeader } from '@/shared/ui';
import {
  CELL_STATE,
  createField,
  createShips,
  fillRandom,
  listOfShip,
  ORIENTATION,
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

export const PlacementScreen: FC<PlacementScreenProps> = ({ players, onPlayersChange, onReady }) => {
  const [field, setField] = useState(() => createField(SIZE_FIELD));
  const [orientation, setOrientation] = useState<ORIENTATION>(ORIENTATION.HORIZONTAL);
  const [isFleetPlaced, setIsFleetPlaced] = useState(false);

  const handleNameChange = (index: number, value: string) => {
    const nextPlayers = [...players];
    nextPlayers[index] = value;
    onPlayersChange(nextPlayers);
  };

  const handleAutoPlace = () => {
    const nextField = createField(SIZE_FIELD);
    const ships = createShips(listOfShip);
    fillRandom(nextField, ships);
    for (const row of nextField) {
      for (const cell of row.cells) {
        if (cell.ship !== -1) {
          cell.state = CELL_STATE.SHIP;
        }
      }
    }
    setField(nextField);
    setIsFleetPlaced(true);
  };

  const handleClear = () => {
    setField(createField(SIZE_FIELD));
    setIsFleetPlaced(false);
  };

  const handleToggleOrientation = () => {
    setOrientation((current) => (current === ORIENTATION.HORIZONTAL ? ORIENTATION.VERTICAL : ORIENTATION.HORIZONTAL));
  };

  return (
    <div className="placement-screen">
      <PageHeader title="Расстановка кораблей" subtitle="Расставьте корабли на поле" />
      <Card className="placement-screen__panel">
        <PlacementPanel players={players} onNameChange={handleNameChange} />
        <PlacementBody field={field} isFleetPlaced={isFleetPlaced} />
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
