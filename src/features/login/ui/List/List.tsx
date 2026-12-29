import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { SelectionCard } from '@/shared/ui';

import './List.scss';

interface ListProps {
  value: number;
  onCountPlayerChange: (countPlayers: number) => void;
}

export const List: FC<ListProps> = ({ value, onCountPlayerChange }) => {
  const t = useTranslation();
  const handleOnePlayerClick = () => {
    onCountPlayerChange(1);
  };
  const handleTwoPlayersClick = () => {
    onCountPlayerChange(2);
  };

  return (
    <div className="list">
      <SelectionCard
        title={t('game.local.onePlayer')}
        description={t('game.local.onePlayerDescription')}
        selected={value === 1}
        onClick={handleOnePlayerClick}
      />
      <SelectionCard
        title={t('game.local.twoPlayers')}
        description={t('game.local.twoPlayersDescription')}
        selected={value === 2}
        onClick={handleTwoPlayersClick}
      />
    </div>
  );
};
