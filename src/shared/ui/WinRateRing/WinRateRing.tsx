import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './WinRateRing.scss';

export type WinRateRingLegendItem = {
  color: string;
  label: ReactNode;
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
  const safePercent = Math.min(100, Math.max(0, percent));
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
          <div className="ui-win-rate-ring__big">{displayValue}</div>
          <div className="ui-win-rate-ring__small">{label}</div>
        </div>
      </div>
      <div className="ui-win-rate-ring__legend" aria-label={label}>
        {legend.map((item, index) => (
          <div key={index} className="ui-win-rate-ring__legend-item">
            <span className="ui-win-rate-ring__legend-dot" style={{ background: item.color }} />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      <table className="ui-win-rate-ring__sr-only">
        <caption>{label}</caption>
        <tbody>
          <tr>
            <th>Значение</th>
            <td>{displayValue}</td>
          </tr>
          {legend.map((item, index) => (
            <tr key={index}>
              <th>Показатель {index + 1}</th>
              <td>{item.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
