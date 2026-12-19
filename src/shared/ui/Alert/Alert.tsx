import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

import './Alert.scss';

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant: 'error' | 'success' | 'warning';
  icon?: ReactNode;
  children: ReactNode;
}

export const Alert: FC<AlertProps> = ({ variant, icon, className, children, role, ...props }) => (
  <div
    {...props}
    className={clsx('ui-alert', `ui-alert--${variant}`, className)}
    role={role ?? (variant === 'error' ? 'alert' : variant === 'success' ? 'status' : undefined)}
  >
    {icon !== undefined && (
      <span className="ui-alert__icon" aria-hidden="true">
        {icon}
      </span>
    )}
    <div className="ui-alert__content">
      <Typography as="div" variant="small" weight="regular" color="inherit">
        {children}
      </Typography>
    </div>
  </div>
);
