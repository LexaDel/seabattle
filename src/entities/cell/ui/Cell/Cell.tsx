import type { Cell as CellModel } from '@seabattle/game-core';
import type { FC } from 'react';

import './Cell.scss';

export interface CellProps {
  cell: CellModel;
  onCellClick?: (x: number, y: number) => void;
}

export const Cell: FC<CellProps> = ({ cell, onCellClick }) => {
  const { x, y, state, highlight } = cell;
  const className = `cell ${state}${highlight ? ' highlight' : ''}`;

  const handleClick = () => {
    onCellClick?.(x, y);
  };

  return <div className={className} onClick={handleClick} />;
};
