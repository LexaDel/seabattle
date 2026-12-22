import type { CellPreview, CellView } from '@/entities/cell';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { FC } from 'react';

import { Cell } from '@/entities/cell';

import type { FieldPreview } from '../../model';

import { useShipSegment } from '../../lib';

import './Row.scss';

export interface RowView {
  x: number;
  cells: CellView[];
}

export interface RowProps {
  cells: CellView[];
  onCellClick?: (x: number, y: number) => void;
  onCellHover?: (x: number, y: number) => void;
  onCellPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>, x: number, y: number) => void;
  field?: RowView[];
  showShips?: boolean;
  preview?: FieldPreview;
}

export const Row: FC<RowProps> = ({
  cells,
  onCellClick,
  onCellHover,
  onCellPointerDown,
  field,
  showShips = false,
  preview,
}) => {
  const segments = useShipSegment(field ?? [{ x: 0, cells }], cells, showShips);

  return (
    <div className="row">
      {cells.map((cell, index) => {
        const previewState: CellPreview | undefined =
          preview && preview.cells.some((item) => item.x === cell.x && item.y === cell.y)
            ? preview.valid
              ? 'valid'
              : 'invalid'
            : undefined;

        return (
          <Cell
            key={`cell-${cell.x}-${cell.y}`}
            cell={cell}
            onCellClick={onCellClick}
            onCellHover={onCellHover}
            onCellPointerDown={onCellPointerDown}
            orientation={segments[index]?.orientation}
            segment={segments[index]?.segment}
            preview={previewState}
            showShips={showShips}
          />
        );
      })}
    </div>
  );
};
