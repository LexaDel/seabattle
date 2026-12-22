import type { CellView } from '@/entities/cell';
import type { FC } from 'react';

import { Cell } from '@/entities/cell';

import { useShipSegment } from '../../lib';

import './Row.scss';

export interface RowView {
  x: number;
  cells: CellView[];
}

export interface RowProps {
  cells: CellView[];
  onCellClick?: (x: number, y: number) => void;
  field?: RowView[];
  showShips?: boolean;
}

export const Row: FC<RowProps> = ({ cells, onCellClick, field, showShips = false }) => {
  const segments = useShipSegment(field ?? [{ x: 0, cells }], cells, showShips);

  return (
    <div className="row">
      {cells.map((cell, index) => (
        <Cell
          key={`cell-${cell.x}-${cell.y}`}
          cell={cell}
          onCellClick={onCellClick}
          orientation={segments[index]?.orientation}
          segment={segments[index]?.segment}
        />
      ))}
    </div>
  );
};
