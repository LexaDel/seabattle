import type { FC, HTMLAttributes, KeyboardEvent, ReactNode } from 'react';

import clsx from 'clsx';
import { useId, useRef, useState } from 'react';

import { hasContent } from '../../lib';
import { Typography } from '../Typography';

import './Tabs.scss';

export interface TabsItem {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  count?: ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
  panelTitle?: ReactNode;
  panelMeta?: ReactNode;
  content?: ReactNode;
}

export interface TabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onChange'> {
  items: readonly TabsItem[];
  activeValue?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  ariaLabel?: string;
}

export const Tabs: FC<TabsProps> = ({ items, activeValue, defaultValue, onChange, ariaLabel, className, ...props }) => {
  const baseId = useId();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(
    () => defaultValue ?? items.find((item) => !item.disabled)?.value,
  );

  const isControlled = activeValue !== undefined;
  const currentValue = isControlled ? activeValue : uncontrolledValue;
  const enabledItems = items.filter((item) => !item.disabled);
  const focusableValue = enabledItems.some((item) => item.value === currentValue)
    ? currentValue
    : enabledItems[0]?.value;

  const { 'aria-label': ariaLabelFromProps, ...rootProps } = props;

  const selectValue = (value: string) => {
    if (!isControlled) {
      setUncontrolledValue(value);
    }

    onChange?.(value);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, itemValue: string) => {
    if (enabledItems.length === 0) {
      return;
    }

    const currentIndex = enabledItems.findIndex((item) => item.value === itemValue);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex: number;
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % enabledItems.length;
        break;
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + enabledItems.length) % enabledItems.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = enabledItems.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextItem = enabledItems[nextIndex];

    selectValue(nextItem.value);
    tabRefs.current[nextItem.value]?.focus();
  };

  return (
    <div {...rootProps} className={clsx('ui-tabs', className)}>
      <div role="tablist" aria-label={ariaLabel ?? ariaLabelFromProps} className="ui-tabs__list">
        {items.map((item) => {
          const isActive = item.value === currentValue;

          return (
            <button
              key={item.value}
              ref={(element) => {
                tabRefs.current[item.value] = element;
              }}
              id={`${baseId}-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`${baseId}-panel-${item.value}`}
              aria-label={item.ariaLabel}
              tabIndex={item.value === focusableValue ? 0 : -1}
              disabled={item.disabled}
              className={clsx('ui-tabs__tab', isActive && 'ui-tabs__tab--active')}
              onClick={() => {
                selectValue(item.value);
              }}
              onKeyDown={(event) => {
                handleTabKeyDown(event, item.value);
              }}
            >
              {hasContent(item.icon) && (
                <span className="ui-tabs__icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span className="ui-tabs__label">{item.label}</span>
              {hasContent(item.count) && (
                <span className="ui-tabs__count" aria-hidden="true">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {items.map((item) => {
        const isActive = item.value === currentValue;

        return (
          <div
            key={item.value}
            id={`${baseId}-panel-${item.value}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${item.value}`}
            hidden={!isActive}
            className="ui-tabs__panel"
          >
            {(hasContent(item.panelTitle) || hasContent(item.panelMeta)) && (
              <div className="ui-tabs__panel-header">
                {hasContent(item.panelTitle) && <h3 className="ui-tabs__panel-title">{item.panelTitle}</h3>}
                {hasContent(item.panelMeta) && (
                  <Typography as="span" variant="caption" color="muted" className="ui-tabs__panel-meta">
                    {item.panelMeta}
                  </Typography>
                )}
              </div>
            )}
            {item.content}
          </div>
        );
      })}
    </div>
  );
};
