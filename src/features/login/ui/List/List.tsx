import type { ChangeEvent, FC } from 'react';

import './List.scss';

interface ListProps {
  onCountPlayerChange: (countPlayers: number) => void;
}

export const List: FC<ListProps> = ({ onCountPlayerChange }) => {
  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    onCountPlayerChange(Number(e.target.value));
  };

  return (
    <div className="list">
      <select className="list__select" onChange={handleChange} aria-label="Количество игроков">
        <option value={1}>1 игрок</option>
        <option value={2}>2 игрока</option>
      </select>
    </div>
  );
};
