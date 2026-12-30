import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';
import { WinRateRingTable } from './WinRateRingTable';

import './WinRateRing.scss';

export type WinRateRingLegendItem = {
  color: string;
  label: ReactNode;
  valueText?: string;
};

export interface WinRateRingProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  percent: number;
  label: string;
  valueLabel?: string;
  legend: WinRateRingLegendItem[];
}

const RADIUS = 56;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const WinRateRing: FC<WinRateRingProps> = ({ percent, label, valueLabel, legend, className, ...props }) => {
  const safePercent = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));
  const dashOffset = CIRCUMFERENCE * (1 - safePercent / 100);
  const displayValue = valueLabel ?? `${safePercent}%`;

  return (
    <div {...props} className={clsx('ui-win-rate-ring', className)}>
      <div className="ui-win-rate-ring__ring">
        <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">
          <circle
            cx="70"
            cy="70"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            className="ui-win-rate-ring__track"
          />
          <circle
            cx="70"
            cy="70"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="ui-win-rate-ring__value"
          />
        </svg>
        <div className="ui-win-rate-ring__center">
          <Typography as="div" variant="h1" weight="bold" className="ui-win-rate-ring__big">
            {displayValue}
          </Typography>
          <Typography as="div" variant="caption" color="secondary">
            {label}
          </Typography>
        </div>
      </div>
      <div className="ui-win-rate-ring__legend" role="list" aria-label={label}>
        {legend.map((item, index) => (
          <div key={index} className="ui-win-rate-ring__legend-item" role="listitem">
            <span className="ui-win-rate-ring__legend-dot" style={{ background: item.color }} aria-hidden="true" />
            <Typography as="span" variant="small" weight="regular">
              {item.valueText !== undefined ? `${item.label} — ${item.valueText}` : item.label}
            </Typography>
          </div>
        ))}
      </div>
      <WinRateRingTable label={label} displayValue={displayValue} legend={legend} />
    </div>
  );
};
