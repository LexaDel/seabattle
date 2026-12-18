import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './Pagination.scss';

export interface PaginationProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export const Pagination: FC<PaginationProps> = ({ className, children, ...props }) => (
  <nav {...props} className={clsx('ui-pagination', className)} aria-label={props['aria-label'] ?? 'Пагинация'}>
    {children}
  </nav>
);
