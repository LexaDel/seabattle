import type { PointerEvent as ReactPointerEvent } from 'react';
import type { FC } from 'react';

import { Fragment } from 'react';

import type { FieldPreview } from '../../model';
import type { RowView } from '../Row';

import { Row } from '../Row';

export type { RowView };

import './Field.scss';

export interface FieldProps {
  playerID?: string;
  field: RowView[];
  onCellClick?: (x: number, y: number) => void;
  onCellHover?: (x: number, y: number) => void;
  onCellPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>, x: number, y: number) => void;
  showShips?: boolean;
  preview?: FieldPreview;
}

const LETTERS = 'АБВГДЕЖЗИК';

function getColumnLabel(index: number): string {
  return LETTERS[index] ?? String(index + 1);
}

export const Field: FC<FieldProps> = ({
  playerID = 'bot',
  field,
  onCellClick,
  onCellHover,
  onCellPointerDown,
  showShips = false,
  preview,
}) => {
  const className = `seabattle-field player-${playerID}`;
  const columnCount = field[0]?.cells.length ?? field.length;

  return (
    <div
      className={className}
      style={{
        gridTemplateColumns: `var(--field-coord-size) repeat(${columnCount}, var(--cell-size))`,
        gridTemplateRows: `var(--field-coord-size) repeat(${field.length}, var(--cell-size))`,
      }}
    >
      <div className="field-coord field-coord--corner" aria-hidden="true" />
      {Array.from({ length: columnCount }, (_, index) => (
        <div key={`col-${index}`} className="field-coord field-coord--col" aria-hidden="true">
          {getColumnLabel(index)}
        </div>
      ))}
      {field.map((row, rowIndex) => (
        <Fragment key={row.x.toString()}>
          <div className="field-coord field-coord--row" aria-hidden="true">
            {rowIndex + 1}
          </div>
          <Row
            cells={row.cells}
            onCellClick={onCellClick}
            onCellHover={onCellHover}
            onCellPointerDown={onCellPointerDown}
            field={field}
            showShips={showShips}
            preview={preview}
          />
        </Fragment>
      ))}
    </div>
  );
};
