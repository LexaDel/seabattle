import type { FC, HTMLAttributes, KeyboardEvent, ReactNode } from 'react';

import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import './ShipRow.scss';

export interface ShipRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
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
  onKeyDown,
  ...props
}) => {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || placed || !props.onClick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      (props.onClick as unknown as (e: unknown) => void)(event);
    }
  };

  return (
    <div
      {...props}
      className={clsx('ui-ship-row', placed && 'ui-ship-row--placed', selected && 'ui-ship-row--selected', className)}
      role={props.onClick ? 'button' : undefined}
      tabIndex={props.onClick && !placed ? 0 : undefined}
      aria-pressed={props.onClick ? selected : undefined}
      onKeyDown={handleKeyDown}
    >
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
};
