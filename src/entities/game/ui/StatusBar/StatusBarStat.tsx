import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '@/shared/ui';

export interface StatusBarStatProps extends HTMLAttributes<HTMLSpanElement> {
  label: ReactNode;
  value: ReactNode;
}

export const StatusBarStat: FC<StatusBarStatProps> = ({ label, value, className, ...props }) => (
  <Typography
    as="span"
    {...props}
    variant="small"
    color="secondary"
    className={clsx('ui-status-bar__stat', className)}
  >
    {label}:{' '}
    <Typography as="strong" variant="mono" weight="semibold">
      {value}
    </Typography>
  </Typography>
);
