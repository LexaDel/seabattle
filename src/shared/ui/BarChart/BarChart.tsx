import type { FC, HTMLAttributes } from 'react';

import clsx from 'clsx';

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
              <div className="ui-bar-chart__label">{item.label}</div>
            </div>
          );
        })}
      </div>
      <table className="ui-bar-chart__table ui-bar-chart__sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th>Метка</th>
            <th>Значение</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.label}>
              <td>{item.label}</td>
              <td>{item.title ?? item.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
