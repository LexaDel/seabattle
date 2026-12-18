import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './StatCard.scss';

export interface StatCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  label: ReactNode;
  value: ReactNode;
  delta?: ReactNode;
}

export const StatCard: FC<StatCardProps> = ({ label, value, delta, className, ...props }) => (
  <div {...props} className={clsx('ui-stat-card', className)}>
    <div className="ui-stat-card__label">{label}</div>
    <div className="ui-stat-card__value">{value}</div>
    {delta !== undefined && <div className="ui-stat-card__delta">{delta}</div>}
  </div>
);
