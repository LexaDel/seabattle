import type { FC } from 'react';

import * as React from 'react';

import './List.scss';

interface ListProps {
  onCountPlayerChange: (countPlayers: number) => void;
}

export const List: FC<ListProps> = ({ onCountPlayerChange }) => {
  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onCountPlayerChange(Number(e.target.value));
  };

  return (
    <div className="list">
      <select onChange={handleChange}>
        <option value={1}>1 игрок</option>
        <option value={2}>2 игрока</option>
      </select>
    </div>
  );
};
