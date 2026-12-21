import type { FC, HTMLAttributes, ReactNode } from 'react';

import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import './StatusBar.scss';

export interface StatusBarProps extends HTMLAttributes<HTMLDivElement> {
  hint?: ReactNode;
  children: ReactNode;
}

export const StatusBar: FC<StatusBarProps> = ({ hint, className, children, ...props }) => {
  const hasHint = hint !== undefined;

  return (
    <div {...props} className={clsx('ui-status-bar', className)}>
      <div className="ui-status-bar__left">{children}</div>
      <Typography
        as="span"
        variant="caption"
        className={clsx('ui-status-bar__hint', !hasHint && 'ui-status-bar__hint--empty')}
        aria-hidden={hasHint ? undefined : true}
      >
        {hint}
      </Typography>
    </div>
  );
};
