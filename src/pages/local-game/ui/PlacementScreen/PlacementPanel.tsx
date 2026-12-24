import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Input } from '@/shared/ui';

type PlacementPanelProps = {
  players: string[];
  onNameChange: (index: number, value: string) => void;
};

export const PlacementPanel: FC<PlacementPanelProps> = ({ players, onNameChange }) => {
  const t = useTranslation();

  return (
    <div className="placement-screen__names">
      {players.map((name, index) => (
        <Input
          key={index}
          label={players.length > 1 ? t('game.placement.playerN', { n: index + 1 }) : t('game.placement.playerName')}
          value={name}
          onChange={(event) => onNameChange(index, event.target.value)}
          maxLength={24}
          autoComplete="off"
        />
      ))}
    </div>
  );
};
