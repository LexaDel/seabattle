import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './Avatar.scss';

export type AvatarSize = 'sm' | 'base' | 'lg';

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  size?: AvatarSize;
  children: ReactNode;
}

export const Avatar: FC<AvatarProps> = ({ size = 'base', className, children, ...props }) => (
  <span {...props} className={clsx('ui-avatar', size !== 'base' && `ui-avatar--${size}`, className)}>
    {children}
  </span>
);
