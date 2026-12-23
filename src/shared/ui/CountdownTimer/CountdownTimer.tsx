import type { FC } from 'react';

import { formatCountdown } from '@/shared/lib/formatCountdown';
import clsx from 'clsx';

import { Typography } from '../Typography';

import './CountdownTimer.scss';

export interface CountdownTimerProps {
  remainingSeconds: number;
  label: string;
  status?: string | null;
  className?: string;
}

export const CountdownTimer: FC<CountdownTimerProps> = ({ remainingSeconds, label, status, className }) => (
  <div className={clsx('ui-countdown-timer', className)}>
    <Typography
      as="span"
      className="ui-countdown-timer__value"
      color="primary"
      role="timer"
      aria-label={label}
      variant="h3"
      weight="semibold"
    >
      {formatCountdown(remainingSeconds)}
    </Typography>
    {status ? (
      <Typography as="p" className="ui-countdown-timer__status" color="secondary" role="status" variant="small">
        {status}
      </Typography>
    ) : null}
  </div>
);
