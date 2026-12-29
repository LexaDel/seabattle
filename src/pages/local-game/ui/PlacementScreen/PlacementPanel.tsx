import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';

import { PlayerNameInput } from './PlayerNameInput';

type PlacementPanelProps = {
  players: string[];
  onNameChange: (index: number, value: string) => void;
};

export const PlacementPanel: FC<PlacementPanelProps> = ({ players, onNameChange }) => {
  const t = useTranslation();

  return (
    <div className="placement-screen__names">
      {players.map((name, index) => (
        <PlayerNameInput
          key={index}
          index={index}
          label={players.length > 1 ? t('game.placement.playerN', { n: index + 1 }) : t('game.placement.playerName')}
          value={name}
          onNameChange={onNameChange}
        />
      ))}
    </div>
  );
};
