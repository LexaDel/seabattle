import type { FC } from 'react';

import * as React from 'react';

import type { Cell as CellModel } from '../../model/types';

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
