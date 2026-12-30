import type { FC } from 'react';

import clsx from 'clsx';

import type { BarChartProps } from './types';

import { BarChartBar } from './BarChartBar';
import { BarChartTable } from './BarChartTable';
import { useBarChartInteraction } from './useBarChartInteraction';

import './BarChart.scss';

export const BarChart: FC<BarChartProps> = ({ items, max, ariaLabel, className, ...props }) => {
  const computedMax = max ?? Math.max(1, ...items.map((item) => item.value));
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
            heightPercent={(Math.max(0, item.value) / computedMax) * 100}
            tabIndex={index === activeFocusIndex ? 0 : -1}
            isTooltipVisible={index === tooltipIndex}
          />
        ))}
      </div>
      <BarChartTable items={items} caption={ariaLabel} />
    </div>
  );
};
