import type { FC, HTMLAttributes, ReactNode } from 'react';

import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import './TurnIndicator.scss';

export type TurnIndicatorOwner = 'player' | 'enemy';
export type TurnIndicatorVariant = 'pill' | 'dot';

export interface TurnIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  owner: TurnIndicatorOwner;
  variant?: TurnIndicatorVariant;
  children?: ReactNode;
}

export const TurnIndicator: FC<TurnIndicatorProps> = ({ owner, variant = 'pill', className, children, ...props }) => (
  <div
    {...props}
    className={clsx(
      'ui-turn-indicator',
      `ui-turn-indicator--${owner}`,
      variant === 'dot' && 'ui-turn-indicator--dot',
      className,
    )}
  >
    <span className="ui-turn-indicator__dot" aria-hidden="true" />
    {variant === 'pill' && children !== undefined && (
      <Typography as="span" variant="small" weight="medium" className="ui-turn-indicator__label">
        {children}
      </Typography>
    )}
  </div>
);
