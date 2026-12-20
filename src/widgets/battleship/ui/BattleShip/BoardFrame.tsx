import type { FC, ReactNode } from 'react';

import './BoardFrame.scss';

type BoardFrameProps = {
  children: ReactNode;
};

export const BoardFrame: FC<BoardFrameProps> = ({ children }) => <div className="board">{children}</div>;
