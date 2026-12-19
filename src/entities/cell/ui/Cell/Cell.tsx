import type { FC } from 'react';

import './Cell.scss';

export interface CellView {
  x: number;
  y: number;
  state: string;
  ship: number;
  highlight: boolean;
}

export interface CellProps {
  cell: CellView;
  onCellClick?: (x: number, y: number) => void;
  disabled?: boolean;
}

const LETTERS = 'АБВГДЕЖЗИК';

function getCellLabel(x: number, y: number): string {
  const column = LETTERS[x] ?? String(x + 1);
  return `Клетка ${column}${y + 1}`;
}

export const Cell: FC<CellProps> = ({ cell, onCellClick, disabled = false }) => {
  const { x, y, state, highlight } = cell;
  const interactive = Boolean(onCellClick);
  const isDisabled = disabled || !interactive;
  const className = [
    'cell',
    state,
    highlight ? 'highlight' : '',
    interactive ? 'cell--interactive' : '',
    isDisabled && interactive ? 'cell--disabled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleClick = () => {
    if (isDisabled) {
      return;
    }

    onCellClick?.(x, y);
  };

  if (!interactive) {
    return <div className={className} aria-hidden="true" />;
  }

  return (
    <button
      type="button"
      className={className}
      aria-label={getCellLabel(x, y)}
      disabled={disabled}
      onClick={handleClick}
    />
  );
};
