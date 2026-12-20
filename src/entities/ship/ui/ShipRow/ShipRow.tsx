import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '@/shared/ui';

import './ShipRow.scss';

export interface ShipRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  name: ReactNode;
  size: number;
  count?: ReactNode;
  placed?: boolean;
}

export const ShipRow: FC<ShipRowProps> = ({ name, size, count, placed = false, className, ...props }) => (
  <div {...props} className={clsx('ui-ship-row', placed && 'ui-ship-row--placed', className)}>
    <div className="ui-ship-row__preview" aria-hidden="true">
      {Array.from({ length: Math.max(0, size) }, (_, index) => (
        <span key={index} className="ui-ship-row__seg" />
      ))}
    </div>
    <Typography as="span" variant="small" weight="regular" color="secondary" className="ui-ship-row__name">
      {name}
    </Typography>
    {count !== undefined && (
      <Typography as="span" variant="mono" color="muted" className="ui-ship-row__count">
        {count}
      </Typography>
    )}
  </div>
);
