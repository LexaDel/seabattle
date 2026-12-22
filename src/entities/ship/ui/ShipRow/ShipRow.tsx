import type { FC, ButtonHTMLAttributes, ReactNode } from 'react';

import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import './ShipRow.scss';

export interface ShipRowProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title' | 'name'> {
  name: ReactNode;
  size: number;
  count?: ReactNode;
  placed?: boolean;
  selected?: boolean;
}

export const ShipRow: FC<ShipRowProps> = ({
  name,
  size,
  count,
  placed = false,
  selected = false,
  className,
  disabled = false,
  ...props
}) => (
  <button
    type="button"
    {...props}
    disabled={placed || disabled}
    className={clsx('ui-ship-row', placed && 'ui-ship-row--placed', selected && 'ui-ship-row--selected', className)}
    aria-pressed={selected}
  >
    <span className="ui-ship-row__preview" aria-hidden="true">
      {Array.from({ length: Math.max(0, size) }, (_, index) => (
        <span key={index} className="ui-ship-row__seg" />
      ))}
    </span>
    <Typography as="span" variant="small" weight="regular" color="secondary" className="ui-ship-row__name">
      {name}
    </Typography>
    {count !== undefined && (
      <Typography as="span" variant="mono" color="muted" className="ui-ship-row__count">
        {count}
      </Typography>
    )}
  </button>
);
