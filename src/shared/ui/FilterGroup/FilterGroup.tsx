import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './FilterGroup.scss';

export interface FilterGroupProps extends HTMLAttributes<HTMLDivElement> {
  orientation?: 'horizontal' | 'vertical';
  children: ReactNode;
}

export const FilterGroup: FC<FilterGroupProps> = ({ orientation = 'horizontal', className, children, ...props }) => (
  <div
    {...props}
    className={clsx('ui-filter-group', orientation === 'vertical' && 'ui-filter-group--vertical', className)}
  >
    {children}
  </div>
);
