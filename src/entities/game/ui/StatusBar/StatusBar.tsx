import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '@/shared/ui';

import './StatusBar.scss';

export interface StatusBarProps extends HTMLAttributes<HTMLDivElement> {
  hint?: ReactNode;
  children: ReactNode;
}

export const StatusBar: FC<StatusBarProps> = ({ hint, className, children, ...props }) => (
  <div {...props} className={clsx('ui-status-bar', className)}>
    <div className="ui-status-bar__left">{children}</div>
    {hint !== undefined && (
      <Typography as="span" variant="caption" className="ui-status-bar__hint">
        {hint}
      </Typography>
    )}
  </div>
);
