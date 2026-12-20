import type { ButtonHTMLAttributes, FC } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

export interface PaginationItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export const PaginationItem: FC<PaginationItemProps> = ({
  active = false,
  className,
  type = 'button',
  children,
  ...props
}) => (
  <button
    {...props}
    type={type}
    aria-current={active ? 'page' : props['aria-current']}
    className={clsx('ui-pagination__item', active && 'ui-pagination__item--active', className)}
  >
    <Typography as="span" variant="small" weight="medium" color="inherit">
      {children}
    </Typography>
  </button>
);
