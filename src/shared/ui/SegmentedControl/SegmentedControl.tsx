import type { JSX, MouseEvent, ReactNode } from 'react';

import clsx from 'clsx';

import './SegmentedControl.scss';

export type SegmentedControlSize = 'sm' | 'md';

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  values: readonly SegmentedControlOption<T>[];
  activeValue: T;
  onChange: (value: T) => void;
  size?: SegmentedControlSize;
  className?: string;
}

export const SegmentedControl = <T extends string>({
  values,
  activeValue,
  onChange,
  size = 'md',
  className,
}: SegmentedControlProps<T>): JSX.Element => {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onChange(event.currentTarget.dataset.value as T);
  };

  return (
    <div className={clsx('ui-segmented-control', `ui-segmented-control--${size}`, className)} role="group">
      {values.map((option) => {
        const isActive = option.value === activeValue;

        return (
          <button
            key={option.value}
            type="button"
            className={clsx('ui-segmented-control__item', isActive && 'ui-segmented-control__item--active')}
            aria-pressed={isActive}
            data-value={option.value}
            onClick={handleClick}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
};
