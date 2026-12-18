import type { ButtonHTMLAttributes, FC } from 'react';

import clsx from 'clsx';

export interface FilterGroupItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export const FilterGroupItem: FC<FilterGroupItemProps> = ({ active = false, className, type = 'button', ...props }) => (
  <button
    {...props}
    type={type}
    className={clsx('ui-filter-group__item', active && 'ui-filter-group__item--active', className)}
  />
);
