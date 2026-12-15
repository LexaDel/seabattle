import type { FC } from 'react';

import './GameOver.scss';

interface GameOverProps {
  winner?: string;
}

export const GameOver: FC<GameOverProps> = ({ winner }) => {
  return (
    <div className="game-over">
      <h1> Игра окончена </h1>
      <div>Победил {winner}</div>
    </div>
  );
};
