import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './TurnIndicator.scss';

export type TurnIndicatorOwner = 'player' | 'enemy';

export interface TurnIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  owner: TurnIndicatorOwner;
  children: ReactNode;
}

export const TurnIndicator: FC<TurnIndicatorProps> = ({ owner, className, children, ...props }) => (
  <div {...props} className={clsx('ui-turn-indicator', `ui-turn-indicator--${owner}`, className)}>
    <span className="ui-turn-indicator__dot" aria-hidden="true" />
    <span>{children}</span>
  </div>
);
