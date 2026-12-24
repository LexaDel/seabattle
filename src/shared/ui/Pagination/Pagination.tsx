import type { FC, HTMLAttributes, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';
import clsx from 'clsx';

import './Pagination.scss';

export interface PaginationProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export const Pagination: FC<PaginationProps> = ({ className, children, ...props }) => {
  const t = useTranslation();

  return (
    <nav
      {...props}
      className={clsx('ui-pagination', className)}
      aria-label={props['aria-label'] ?? t('common.pagination')}
    >
      {children}
    </nav>
  );
};
