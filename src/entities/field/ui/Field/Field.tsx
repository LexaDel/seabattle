import type { CellView } from '@/entities/cell';
import type { FC } from 'react';

import { Row } from '../Row';

import './Field.scss';

export interface RowView {
  x: number;
  cells: CellView[];
}

export interface FieldProps {
  playerID?: string;
  field: RowView[];
  onCellClick?: (x: number, y: number) => void;
}

export const Field: FC<FieldProps> = ({ playerID = 'bot', field, onCellClick }) => {
  const className = `seabattle-field player-${playerID}`;
  return (
    <div className={className}>
      {field.map((row) => (
        <Row key={row.x.toString()} cells={row.cells} onCellClick={onCellClick} />
      ))}
    </div>
  );
};
