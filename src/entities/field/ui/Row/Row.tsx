import type { FC } from 'react';

import type { CellView } from '../../../cell';

import { Cell } from '../../../cell';

import './Row.scss';

export interface RowProps {
  cells: CellView[];
  onCellClick?: (x: number, y: number) => void;
}

export const Row: FC<RowProps> = ({ cells, onCellClick }) => {
  return (
    <div className="row">
      {cells.map((cell) => (
        <Cell key={`cell-${cell.x}-${cell.y}`} cell={cell} onCellClick={onCellClick} />
      ))}
    </div>
  );
};
