import type { FC, ReactNode } from 'react';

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
  headerRight?: ReactNode;
};

export const BoardSection: FC<BoardSectionProps> = ({
  title,
  playerID,
  field,
  onCellClick,
  showShips,
  headerRight,
}) => (
  <section>
    <div className="board-title-row">
      <Typography as="h2" variant="h3" className="board-title">
        {title}
      </Typography>
      {headerRight}
    </div>
    <BoardFrame>
      <Field playerID={playerID} field={field} onCellClick={onCellClick} showShips={showShips} />
    </BoardFrame>
  </section>
);
