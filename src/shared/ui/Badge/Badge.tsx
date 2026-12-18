import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './Badge.scss';

export type BadgeVariant = 'win' | 'loss' | 'draw' | 'tag';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant: BadgeVariant;
  children: ReactNode;
}

export const Badge: FC<BadgeProps> = ({ variant, className, children, ...props }) => (
  <span {...props} className={clsx('ui-badge', `ui-badge--${variant}`, className)}>
    {children}
  </span>
);
