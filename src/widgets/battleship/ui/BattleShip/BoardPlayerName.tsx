import type { FC } from 'react';

import { Typography } from '@/shared/ui';

import './BoardPlayerName.scss';

type BoardPlayerNameProps = {
  name: string;
  active: boolean;
};

export const BoardPlayerName: FC<BoardPlayerNameProps> = ({ name, active }) => (
  <Typography
    as="p"
    variant="small"
    weight="semibold"
    color={active ? 'primary' : 'muted'}
    className="board-status__name"
  >
    {name}
  </Typography>
);
