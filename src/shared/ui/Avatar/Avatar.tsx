import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

import './Avatar.scss';

export type AvatarSize = 'sm' | 'base' | 'lg';

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  size?: AvatarSize;
  children: ReactNode;
}

export const Avatar: FC<AvatarProps> = ({ size = 'base', className, children, color: _color, ...props }) => (
  <Typography
    as="span"
    {...props}
    variant="body"
    weight={size === 'lg' ? 'bold' : 'semibold'}
    color="inherit"
    className={clsx('ui-avatar', size !== 'base' && `ui-avatar--${size}`, className)}
  >
    {children}
  </Typography>
);
