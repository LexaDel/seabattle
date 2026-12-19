import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

import './PageHeader.scss';

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

export const PageHeader: FC<PageHeaderProps> = ({ title, subtitle, actions, className, ...props }) => (
  <div {...props} className={clsx('ui-page-header', className)}>
    <div className="ui-page-header__content">
      <Typography as="h1" variant="h1" className="ui-page-header__title">
        {title}
      </Typography>
      {subtitle !== undefined && (
        <Typography variant="body" color="secondary" className="ui-page-header__subtitle">
          {subtitle}
        </Typography>
      )}
    </div>
    {actions !== undefined && <div className="ui-page-header__actions">{actions}</div>}
  </div>
);
