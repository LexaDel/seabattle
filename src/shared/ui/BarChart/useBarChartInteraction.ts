import type { FocusEvent, KeyboardEvent, MouseEvent, RefObject } from 'react';

import { useRef, useState } from 'react';

export interface UseBarChartInteractionResult {
  barsRef: RefObject<HTMLDivElement | null>;
  activeFocusIndex: number;
  tooltipIndex: number | null;
  handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  handleMouseOver: (event: MouseEvent<HTMLDivElement>) => void;
  handleMouseLeave: () => void;
  handleFocus: (event: FocusEvent<HTMLDivElement>) => void;
  handleBlur: (event: FocusEvent<HTMLDivElement>) => void;
}

const getBarIndexFromTarget = (target: EventTarget | null): number | null => {
  if (!(target instanceof HTMLElement)) {
    return null;
  }

  const indexValue = target.closest<HTMLElement>('[data-bar-index]')?.dataset.barIndex;
  return indexValue === undefined ? null : Number(indexValue);
};

export function useBarChartInteraction(itemCount: number): UseBarChartInteractionResult {
  const barsRef = useRef<HTMLDivElement | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [tooltipIndex, setTooltipIndex] = useState<number | null>(null);
  const activeFocusIndex = itemCount === 0 ? -1 : Math.max(0, Math.min(focusIndex, itemCount - 1));

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (itemCount === 0) {
      return;
    }

    if (event.key === 'Escape') {
      setTooltipIndex(null);
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = Math.min(itemCount - 1, activeFocusIndex + 1);
    } else if (event.key === 'ArrowLeft') {
      nextIndex = Math.max(0, activeFocusIndex - 1);
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = itemCount - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    setFocusIndex(nextIndex);
    setTooltipIndex(nextIndex);
    barsRef.current?.querySelectorAll<HTMLButtonElement>('.ui-bar-chart__bar')[nextIndex]?.focus();
  };

  const handleMouseOver = (event: MouseEvent<HTMLDivElement>) => {
    const index = getBarIndexFromTarget(event.target);
    if (index !== null) {
      setTooltipIndex(index);
    }
  };

  const handleMouseLeave = () => {
    setTooltipIndex(null);
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    const index = getBarIndexFromTarget(event.target);
    if (index !== null) {
      setFocusIndex(index);
      setTooltipIndex(index);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return;
    }

    setTooltipIndex(null);
  };

  return {
    barsRef,
    activeFocusIndex,
    tooltipIndex,
    handleKeyDown,
    handleMouseOver,
    handleMouseLeave,
    handleFocus,
    handleBlur,
  };
}
