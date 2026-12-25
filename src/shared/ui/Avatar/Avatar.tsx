import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

import './Avatar.scss';

export type AvatarSize = 'sm' | 'base' | 'lg';

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  size?: AvatarSize;
  name?: string;
  children?: ReactNode;
}

export const getInitials = (name: string): string => name.trim().slice(0, 1).toUpperCase() || 'U';

export const Avatar: FC<AvatarProps> = ({ size = 'base', name, className, children, color: _color, ...props }) => (
  <Typography
    as="span"
    {...props}
    variant="body"
    weight={size === 'lg' ? 'bold' : 'semibold'}
    color="inherit"
    className={clsx('ui-avatar', size !== 'base' && `ui-avatar--${size}`, className)}
  >
    {children ?? (name ? getInitials(name) : null)}
  </Typography>
);
