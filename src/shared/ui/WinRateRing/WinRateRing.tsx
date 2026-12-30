import type { FC, HTMLAttributes, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';
import clsx from 'clsx';

import { Typography } from '../Typography';
import { VisuallyHidden } from '../VisuallyHidden';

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
  const t = useTranslation();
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
          <Typography as="div" variant="h1" weight="bold" className="ui-win-rate-ring__big">
            {displayValue}
          </Typography>
          <Typography as="div" variant="caption" color="secondary">
            {label}
          </Typography>
        </div>
      </div>
      <div className="ui-win-rate-ring__legend" aria-label={label}>
        {legend.map((item, index) => (
          <div key={index} className="ui-win-rate-ring__legend-item">
            <span className="ui-win-rate-ring__legend-dot" style={{ background: item.color }} />
            <Typography as="span" variant="small" weight="regular">
              {item.label}
            </Typography>
          </div>
        ))}
      </div>
      <VisuallyHidden as="div">
        <table>
          <caption>
            <Typography as="span" variant="small" color="secondary">
              {label}
            </Typography>
          </caption>
          <tbody>
            <tr>
              <th>
                <Typography as="span" variant="small" color="secondary">
                  {t('common.chart.value')}
                </Typography>
              </th>
              <td>
                <Typography as="span" variant="body" color="inherit">
                  {displayValue}
                </Typography>
              </td>
            </tr>
            {legend.map((item, index) => (
              <tr key={index}>
                <th>
                  <Typography as="span" variant="small" color="secondary">
                    {t('common.chart.metric', { index: index + 1 })}
                  </Typography>
                </th>
                <td>
                  <Typography as="span" variant="body" color="inherit">
                    {item.label}
                  </Typography>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </VisuallyHidden>
    </div>
  );
};
