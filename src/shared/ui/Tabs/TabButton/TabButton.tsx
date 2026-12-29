import type { FC, KeyboardEvent } from 'react';

import clsx from 'clsx';

import type { TabProps } from '../Tab';

import { hasContent } from '../../../lib';

export interface TabButtonProps {
  tab: TabProps;
  baseId: string;
  isActive: boolean;
  tabIndex: number;
  onSelect: (value: string) => void;
  onTabKeyDown: (event: KeyboardEvent<HTMLButtonElement>, tabValue: string) => void;
  onRegisterRef: (value: string, element: HTMLButtonElement | null) => void;
}

export const TabButton: FC<TabButtonProps> = ({
  tab,
  baseId,
  isActive,
  tabIndex,
  onSelect,
  onTabKeyDown,
  onRegisterRef,
}) => {
  const handleRef = (element: HTMLButtonElement | null) => {
    onRegisterRef(tab.value, element);
  };
  const handleClick = () => {
    onSelect(tab.value);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    onTabKeyDown(event, tab.value);
  };

  return (
    <button
      ref={handleRef}
      id={`${baseId}-tab-${tab.value}`}
      type="button"
      role="tab"
      aria-selected={isActive}
      aria-controls={`${baseId}-panel-${tab.value}`}
      aria-label={tab.ariaLabel}
      tabIndex={tabIndex}
      disabled={tab.disabled}
      className={clsx('ui-tabs__tab', isActive && 'ui-tabs__tab--active')}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      {hasContent(tab.icon) && (
        <span className="ui-tabs__icon" aria-hidden="true">
          {tab.icon}
        </span>
      )}
      <span className="ui-tabs__label">{tab.label}</span>
      {hasContent(tab.count) && (
        <span className="ui-tabs__count" aria-hidden="true">
          {tab.count}
        </span>
      )}
    </button>
  );
};
