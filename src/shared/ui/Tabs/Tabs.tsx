import type { FC, HTMLAttributes, KeyboardEvent, ReactNode } from 'react';

import clsx from 'clsx';
import { Children, isValidElement, useId, useRef, useState } from 'react';

import type { TabProps } from './Tab';

import { hasContent } from '../../lib';
import { Typography } from '../Typography';
import { TabButton } from './TabButton';

import './Tabs.scss';

export interface TabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  children?: ReactNode;
  activeValue?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  ariaLabel?: string;
}

export const Tabs: FC<TabsProps> = ({
  children,
  activeValue,
  defaultValue,
  onChange,
  ariaLabel,
  className,
  ...props
}) => {
  const tabs: TabProps[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement<TabProps>(child)) {
      tabs.push(child.props);
    }
  });

  const baseId = useId();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(
    () => defaultValue ?? tabs.find((tab) => !tab.disabled)?.value,
  );

  const isControlled = activeValue !== undefined;
  const currentValue = isControlled ? activeValue : uncontrolledValue;
  const enabledTabs = tabs.filter((tab) => !tab.disabled);
  const focusableValue = enabledTabs.some((tab) => tab.value === currentValue) ? currentValue : enabledTabs[0]?.value;

  const { 'aria-label': ariaLabelFromProps, ...rootProps } = props;

  const selectValue = (value: string) => {
    if (!isControlled) {
      setUncontrolledValue(value);
    }

    onChange?.(value);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, tabValue: string) => {
    if (enabledTabs.length === 0) {
      return;
    }

    const currentIndex = enabledTabs.findIndex((tab) => tab.value === tabValue);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex: number;
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % enabledTabs.length;
        break;
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + enabledTabs.length) % enabledTabs.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = enabledTabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextTab = enabledTabs[nextIndex];

    selectValue(nextTab.value);
    tabRefs.current[nextTab.value]?.focus();
  };

  const registerTabRef = (value: string, element: HTMLButtonElement | null) => {
    tabRefs.current[value] = element;
  };

  return (
    <div {...rootProps} className={clsx('ui-tabs', className)}>
      <div role="tablist" aria-label={ariaLabel ?? ariaLabelFromProps} className="ui-tabs__list">
        {tabs.map((tab) => {
          const isActive = tab.value === currentValue;

          return (
            <TabButton
              key={tab.value}
              tab={tab}
              baseId={baseId}
              isActive={isActive}
              tabIndex={tab.value === focusableValue ? 0 : -1}
              onSelect={selectValue}
              onTabKeyDown={handleTabKeyDown}
              onRegisterRef={registerTabRef}
            />
          );
        })}
      </div>

      {tabs.map((tab) => {
        const isActive = tab.value === currentValue;

        return (
          <div
            key={tab.value}
            id={`${baseId}-panel-${tab.value}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${tab.value}`}
            hidden={!isActive}
            className="ui-tabs__panel"
          >
            {(hasContent(tab.panelTitle) || hasContent(tab.panelMeta)) && (
              <div className="ui-tabs__panel-header">
                {hasContent(tab.panelTitle) && <h3 className="ui-tabs__panel-title">{tab.panelTitle}</h3>}
                {hasContent(tab.panelMeta) && (
                  <Typography as="span" variant="caption" color="muted" className="ui-tabs__panel-meta">
                    {tab.panelMeta}
                  </Typography>
                )}
              </div>
            )}
            {tab.children}
          </div>
        );
      })}
    </div>
  );
};
