import type { PointerEvent as ReactPointerEvent } from 'react';
import type { FC } from 'react';

import type { ShipOrientation, ShipSegment } from '../../model';

import { getCellLabel } from '../../lib';

import './Cell.scss';

export interface CellView {
  x: number;
  y: number;
  state: string;
  ship: number;
  highlight: boolean;
}

export type CellPreview = 'valid' | 'invalid';

export interface CellProps {
  cell: CellView;
  onCellClick?: (x: number, y: number) => void;
  onCellHover?: (x: number, y: number) => void;
  onCellPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>, x: number, y: number) => void;
  disabled?: boolean;
  orientation?: ShipOrientation;
  segment?: ShipSegment;
  preview?: CellPreview;
}

export const Cell: FC<CellProps> = ({
  cell,
  onCellClick,
  onCellHover,
  onCellPointerDown,
  disabled = false,
  orientation,
  segment,
  preview,
}) => {
  const { x, y, state, highlight } = cell;
  const interactive = Boolean(onCellClick);
  const isDisabled = disabled || !interactive;
  const className = [
    'cell',
    state,
    highlight ? 'highlight' : '',
    interactive ? 'cell--interactive' : '',
    isDisabled && interactive ? 'cell--disabled' : '',
    preview ? `cell--preview-${preview}` : '',
    orientation ? `ship-${orientation}` : '',
    segment ? `ship-${segment}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleClick = () => {
    if (isDisabled) {
      return;
    }

    onCellClick?.(x, y);
  };

  const handleHover = () => {
    if (isDisabled) {
      return;
    }

    onCellHover?.(x, y);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (isDisabled) {
      return;
    }

    onCellPointerDown?.(event, x, y);
  };

  if (!interactive) {
    return <div className={className} data-cell-x={x} data-cell-y={y} aria-hidden="true" />;
  }

  const hasShip = cell.ship >= 0 || state === 'hit' || state === 'killed';

  return (
    <button
      type="button"
      className={className}
      data-cell-x={x}
      data-cell-y={y}
      aria-label={getCellLabel(x, y)}
      aria-description={hasShip ? 'Часть корабля' : undefined}
      disabled={disabled}
      onClick={handleClick}
      onMouseEnter={handleHover}
      onFocus={handleHover}
      onPointerDown={handlePointerDown}
    />
  );
};
