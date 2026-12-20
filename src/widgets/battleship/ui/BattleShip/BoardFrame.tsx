import type { FC, ReactNode } from 'react';

import './BoardFrame.scss';

type BoardFrameProps = {
  children: ReactNode;
};

export const BoardFrame: FC<BoardFrameProps> = ({ children }) => (
  <div className="board">
    <div className="flipper">
      <div className="front">{children}</div>
    </div>
  </div>
);
