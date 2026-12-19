import type { FC } from 'react';

import { SelectionCard } from '@/shared/ui';

import './List.scss';

interface ListProps {
  value: number;
  onCountPlayerChange: (countPlayers: number) => void;
}

export const List: FC<ListProps> = ({ value, onCountPlayerChange }) => {
  return (
    <div className="list">
      <SelectionCard
        title="1 игрок"
        description="Игра против компьютера"
        selected={value === 1}
        onClick={() => onCountPlayerChange(1)}
      />
      <SelectionCard
        title="2 игрока"
        description="Игра на одном устройстве"
        selected={value === 2}
        onClick={() => onCountPlayerChange(2)}
      />
    </div>
  );
};
