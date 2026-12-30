import type { RefObject } from 'react';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

export function useTooltipClampShift(tooltipIndex: number | null, barsRef: RefObject<HTMLDivElement | null>): number {
  const [clamped, setClamped] = useState<{ index: number; shift: number } | null>(null);

  const update = useCallback(() => {
    const container = barsRef.current;
    if (tooltipIndex === null || container === null) {
      return;
    }

    const wrap = container.querySelectorAll<HTMLElement>('.ui-bar-chart__bar-wrap')[tooltipIndex];
    const tooltip = wrap?.querySelector<HTMLElement>('.ui-bar-chart__tooltip');
    if (!tooltip) {
      return;
    }

    const containerRect = container.getBoundingClientRect();
    if (containerRect.width === 0) {
      return;
    }

    const tooltipRect = tooltip.getBoundingClientRect();
    const applied = Number.parseFloat(tooltip.style.getPropertyValue('--tooltip-shift-x')) || 0;
    const naturalLeft = tooltipRect.left - applied;
    const naturalRight = tooltipRect.right - applied;

    let shift = 0;
    if (naturalLeft < containerRect.left) {
      shift = containerRect.left - naturalLeft;
    } else if (naturalRight > containerRect.right) {
      shift = containerRect.right - naturalRight;
    }

    setClamped((prev) =>
      prev !== null && prev.index === tooltipIndex && Math.abs(prev.shift - shift) < 0.5
        ? prev
        : { index: tooltipIndex, shift },
    );
  }, [tooltipIndex, barsRef]);

  useLayoutEffect(() => {
    update();
  }, [update]);

  useEffect(() => {
    if (tooltipIndex === null || typeof window === 'undefined') {
      return undefined;
    }

    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [tooltipIndex, update]);

  return clamped !== null && clamped.index === tooltipIndex ? clamped.shift : 0;
}
