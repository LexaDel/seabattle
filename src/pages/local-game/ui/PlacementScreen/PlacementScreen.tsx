import type { PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';

import { ShipPlacementEditor } from '@/features/ship-placement';

import { PlacementPanel } from './PlacementPanel';

import './PlacementScreen.scss';

interface PlacementScreenProps {
  players: string[];
  onPlayersChange: (players: string[]) => void;
  onReady: (placement: PreparedPlacement) => void;
}

export const PlacementScreen: FC<PlacementScreenProps> = ({ players, onPlayersChange, onReady }) => {
  const handleNameChange = (index: number, value: string) => {
    const nextPlayers = [...players];
    nextPlayers[index] = value;
    onPlayersChange(nextPlayers);
  };

  return (
    <ShipPlacementEditor
      playerInfo={<PlacementPanel players={players} onNameChange={handleNameChange} />}
      onReady={onReady}
    />
  );
};
