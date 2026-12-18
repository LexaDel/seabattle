import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

export interface StatusBarStatProps extends HTMLAttributes<HTMLSpanElement> {
  label: ReactNode;
  value: ReactNode;
}

export const StatusBarStat: FC<StatusBarStatProps> = ({ label, value, className, ...props }) => (
  <span {...props} className={clsx('ui-status-bar__stat', className)}>
    {label}: <strong>{value}</strong>
  </span>
);
