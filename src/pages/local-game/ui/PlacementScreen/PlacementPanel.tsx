import type { FC } from 'react';

import { Input } from '@/shared/ui';

type PlacementPanelProps = {
  players: string[];
  onNameChange: (index: number, value: string) => void;
};

export const PlacementPanel: FC<PlacementPanelProps> = ({ players, onNameChange }) => (
  <div className="placement-screen__names">
    {players.map((name, index) => (
      <Input
        key={index}
        label={players.length > 1 ? `Игрок ${index + 1}` : 'Имя игрока'}
        value={name}
        onChange={(event) => onNameChange(index, event.target.value)}
        maxLength={24}
        autoComplete="off"
      />
    ))}
  </div>
);
