import type { FC } from 'react';

import clsx from 'clsx';

import type { BarChartProps } from './types';

import { BarChartBar } from './BarChartBar';
import { BarChartTable } from './BarChartTable';
import { useBarChartInteraction } from './useBarChartInteraction';
import { useTooltipClampShift } from './useTooltipClampShift';

import './BarChart.scss';

const getPositiveFinite = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);

export const BarChart: FC<BarChartProps> = ({ items, max, ariaLabel, labelHeader, className, ...props }) => {
  const fallbackMax = Math.max(1, ...items.map((item) => getPositiveFinite(item.value)));
  const computedMax = max !== undefined && Number.isFinite(max) && max > 0 ? max : fallbackMax;
  const {
    barsRef,
    activeFocusIndex,
    tooltipIndex,
    handleKeyDown,
    handleMouseOver,
    handleMouseLeave,
    handleFocus,
    handleBlur,
  } = useBarChartInteraction(items.length);
  const tooltipShift = useTooltipClampShift(tooltipIndex, barsRef);

  return (
    <div {...props} className={clsx('ui-bar-chart', className)}>
      <div
        ref={barsRef}
        className="ui-bar-chart__bars"
        role="group"
        aria-label={ariaLabel}
        aria-keyshortcuts="ArrowLeft ArrowRight Home End Escape"
        onKeyDown={handleKeyDown}
        onMouseOver={handleMouseOver}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
      >
        {items.map((item, index) => (
          <BarChartBar
            key={item.label}
            item={item}
            index={index}
            heightPercent={(getPositiveFinite(item.value) / computedMax) * 100}
            tabIndex={index === activeFocusIndex ? 0 : -1}
            isTooltipVisible={index === tooltipIndex}
            tooltipShift={index === tooltipIndex ? tooltipShift : 0}
          />
        ))}
      </div>
      <BarChartTable items={items} caption={ariaLabel} labelHeader={labelHeader} />
    </div>
  );
};
