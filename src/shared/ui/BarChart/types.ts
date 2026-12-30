import type { HTMLAttributes, ReactNode } from 'react';

export type BarChartItem = {
  label: string;
  value: number;
  tone?: 'default' | 'loss';
  title?: string;
  tickLabel?: string;
  ariaLabel?: string;
  tooltip?: ReactNode;
};

export interface BarChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  items: BarChartItem[];
  max?: number;
  ariaLabel: string;
  labelHeader?: string;
}
