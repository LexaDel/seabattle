import type { FC } from 'react';

import * as React from 'react';

import type { Row as RowModel } from '../../model/types';

import { Row } from '../Row';

import './Field.scss';

export interface FieldProps {
  playerID?: string;
  field: RowModel[];
  onCellClick?: (x: number, y: number) => void;
}

export interface CellProps {
  x: number;
  y: number;
}

export const Field: FC<FieldProps> = ({ playerID = 'bot', field, onCellClick }) => {
  const className = `seabattle-field player-${playerID}`;
  return (
    <div className={className} key={playerID}>
      {field.map((row) => (
        <Row key={row.x.toString()} x={row.x} cells={row.cells} onCellClick={onCellClick} />
      ))}
    </div>
  );
};
