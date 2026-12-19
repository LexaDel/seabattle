import type { ButtonHTMLAttributes, FC } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

export interface FilterGroupItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export const FilterGroupItem: FC<FilterGroupItemProps> = ({
  active = false,
  className,
  type = 'button',
  children,
  ...props
}) => (
  <button
    {...props}
    type={type}
    className={clsx('ui-filter-group__item', active && 'ui-filter-group__item--active', className)}
  >
    <Typography as="span" variant="small" weight="medium" color="inherit">
      {children}
    </Typography>
  </button>
);
