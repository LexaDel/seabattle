import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './PageHeader.scss';

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

export const PageHeader: FC<PageHeaderProps> = ({ title, subtitle, actions, className, ...props }) => (
  <div {...props} className={clsx('ui-page-header', className)}>
    <div className="ui-page-header__content">
      <h1 className="ui-page-header__title">{title}</h1>
      {subtitle !== undefined && <p className="ui-page-header__subtitle">{subtitle}</p>}
    </div>
    {actions !== undefined && <div className="ui-page-header__actions">{actions}</div>}
  </div>
);
