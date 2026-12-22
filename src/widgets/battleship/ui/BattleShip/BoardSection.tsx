import type { FC } from 'react';

import { Field, type RowView } from '@/entities/field';
import { Typography } from '@/shared/ui';

import { BoardFrame } from './BoardFrame';

import './BoardSection.scss';

type BoardSectionProps = {
  title: string;
  playerID: string;
  field: RowView[];
  onCellClick?: (x: number, y: number) => void;
  showShips?: boolean;
};

export const BoardSection: FC<BoardSectionProps> = ({ title, playerID, field, onCellClick, showShips }) => (
  <section>
    <Typography as="h2" variant="h3" className="board-title">
      {title}
    </Typography>
    <BoardFrame>
      <Field playerID={playerID} field={field} onCellClick={onCellClick} showShips={showShips} />
    </BoardFrame>
  </section>
);
