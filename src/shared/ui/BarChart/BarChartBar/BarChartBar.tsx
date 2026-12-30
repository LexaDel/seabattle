import type { CSSProperties, FC } from 'react';

import clsx from 'clsx';

import type { BarChartItem } from '../types';

import { Typography } from '../../Typography';

import './BarChartBar.scss';

export interface BarChartBarProps {
  item: BarChartItem;
  index: number;
  heightPercent: number;
  tabIndex: number;
  isTooltipVisible: boolean;
  tooltipShift?: number;
}

export const BarChartBar: FC<BarChartBarProps> = ({
  item,
  index,
  heightPercent,
  tabIndex,
  isTooltipVisible,
  tooltipShift = 0,
}) => {
  const tickLabel = item.tickLabel ?? item.label;
  const barLabel = item.ariaLabel ?? item.title ?? `${item.label}: ${item.value}`;

  return (
    <div className={clsx('ui-bar-chart__bar-wrap', isTooltipVisible && 'ui-bar-chart__bar-wrap--tooltip-visible')}>
      <button
        type="button"
        data-bar-index={index}
        className={clsx('ui-bar-chart__bar', item.tone === 'loss' && 'ui-bar-chart__bar--loss')}
        style={{ height: `${heightPercent}%` }}
        tabIndex={tabIndex}
        aria-label={barLabel}
      >
        <span
          className="ui-bar-chart__tooltip"
          style={{ '--tooltip-shift-x': `${tooltipShift}px` } as CSSProperties}
          aria-hidden="true"
        >
          {item.tooltip ?? item.title ?? item.value}
        </span>
      </button>
      {tickLabel.length > 0 && (
        <Typography as="div" variant="caption" className="ui-bar-chart__label">
          {tickLabel}
        </Typography>
      )}
    </div>
  );
};
