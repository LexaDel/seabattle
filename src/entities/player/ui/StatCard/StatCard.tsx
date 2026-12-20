import type { FC, HTMLAttributes, ReactNode } from 'react';

import { Card, Typography } from '@/shared/ui';
import clsx from 'clsx';

import './StatCard.scss';

export interface StatCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  label: ReactNode;
  value: ReactNode;
  delta?: ReactNode;
}

export const StatCard: FC<StatCardProps> = ({ label, value, delta, className, ...props }) => (
  <Card {...props} className={clsx('stat-card', className)}>
    <Typography as="div" variant="caption" className="stat-card__label">
      {label}
    </Typography>
    <Typography as="div" variant="h1" className="stat-card__value">
      {value}
    </Typography>
    {delta !== undefined && (
      <Typography as="div" variant="caption" className="stat-card__delta">
        {delta}
      </Typography>
    )}
  </Card>
);
