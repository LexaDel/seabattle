import type { FC, ReactNode } from 'react';

export interface TabProps {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  count?: ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
  panelTitle?: ReactNode;
  panelMeta?: ReactNode;
  children?: ReactNode;
}

/**
 * Declarative tab item for Tabs: props configure the tab button, children render inside its tab panel.
 */
export const Tab: FC<TabProps> = () => null;
