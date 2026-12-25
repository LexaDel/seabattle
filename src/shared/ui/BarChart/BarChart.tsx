import type { FC, HTMLAttributes } from 'react';

import { useTranslation } from '@/shared/i18n';
import clsx from 'clsx';

import { Typography } from '../Typography';

import './BarChart.scss';

export type BarChartItem = {
  label: string;
  value: number;
  tone?: 'default' | 'loss';
  title?: string;
};

export interface BarChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  items: BarChartItem[];
  max?: number;
  ariaLabel: string;
}

export const BarChart: FC<BarChartProps> = ({ items, max, ariaLabel, className, ...props }) => {
  const t = useTranslation();
  const computedMax = max ?? Math.max(1, ...items.map((item) => item.value));

  return (
    <div {...props} className={clsx('ui-bar-chart', className)}>
      <div className="ui-bar-chart__bars" role="img" aria-label={ariaLabel}>
        {items.map((item) => {
          const height = (Math.max(0, item.value) / computedMax) * 100;

          return (
            <div key={item.label} className="ui-bar-chart__bar-wrap">
              <div
                className={clsx('ui-bar-chart__bar', item.tone === 'loss' && 'ui-bar-chart__bar--loss')}
                style={{ height: `${height}%` }}
                title={item.title}
              />
              <Typography as="div" variant="caption" className="ui-bar-chart__label">
                {item.label}
              </Typography>
            </div>
          );
        })}
      </div>
      <table className="ui-bar-chart__table ui-bar-chart__sr-only">
        <caption>
          <Typography as="span" variant="small" color="secondary">
            {ariaLabel}
          </Typography>
        </caption>
        <thead>
          <tr>
            <th>
              <Typography as="span" variant="small" color="secondary">
                {t('common.chart.label')}
              </Typography>
            </th>
            <th>
              <Typography as="span" variant="small" color="secondary">
                {t('common.chart.value')}
              </Typography>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.label}>
              <td>
                <Typography as="span" variant="body" color="inherit">
                  {item.label}
                </Typography>
              </td>
              <td>
                <Typography as="span" variant="body" color="inherit">
                  {item.title ?? item.value}
                </Typography>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
