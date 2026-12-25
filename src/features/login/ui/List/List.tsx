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

  return (
    <div className="list">
      <SelectionCard
        title={t('game.local.onePlayer')}
        description={t('game.local.onePlayerDescription')}
        selected={value === 1}
        onClick={() => onCountPlayerChange(1)}
      />
      <SelectionCard
        title={t('game.local.twoPlayers')}
        description={t('game.local.twoPlayersDescription')}
        selected={value === 2}
        onClick={() => onCountPlayerChange(2)}
      />
    </div>
  );
};
