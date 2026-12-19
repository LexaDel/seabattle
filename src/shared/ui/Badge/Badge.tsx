import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

import './Badge.scss';

export type BadgeVariant = 'win' | 'loss' | 'draw' | 'tag';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant: BadgeVariant;
  children: ReactNode;
}

export const Badge: FC<BadgeProps> = ({ variant, className, children, color: _color, ...props }) => (
  <Typography
    as="span"
    {...props}
    variant="caption"
    weight="medium"
    color="inherit"
    className={clsx('ui-badge', `ui-badge--${variant}`, className)}
  >
    {children}
  </Typography>
);
