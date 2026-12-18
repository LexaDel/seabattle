import type { FC, HTMLAttributes } from 'react';

import clsx from 'clsx';

import './Card.scss';

export type CardProps = HTMLAttributes<HTMLDivElement>;

export const Card: FC<CardProps> = ({ className, ...props }) => (
  <div {...props} className={clsx('ui-card', className)} />
);
