import type { FC, HTMLAttributes, ReactNode } from 'react';

import { Card } from '@/shared/ui';
import clsx from 'clsx';

import './StatCard.scss';

export interface StatCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  label: ReactNode;
  value: ReactNode;
  delta?: ReactNode;
}

export const StatCard: FC<StatCardProps> = ({ label, value, delta, className, ...props }) => (
  <Card {...props} className={clsx('stat-card', className)}>
    <div className="stat-card__label">{label}</div>
    <div className="stat-card__value">{value}</div>
    {delta !== undefined && <div className="stat-card__delta">{delta}</div>}
  </Card>
);
