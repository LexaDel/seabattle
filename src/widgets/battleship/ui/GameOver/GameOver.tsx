import type { FC } from 'react';

import { Typography } from '@/shared/ui';

import './GameOver.scss';

interface GameOverProps {
  winner?: string;
}

export const GameOver: FC<GameOverProps> = ({ winner }) => {
  return (
    <div className="game-over">
      <Typography as="h1" variant="h2">
        Игра окончена
      </Typography>
      <Typography variant="body">
        Победил {winner}
      </Typography>
    </div>
  );
};
