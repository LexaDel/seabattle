import type { FC, HTMLAttributes } from 'react';

import { useTranslation } from '@/shared/i18n';
import clsx from 'clsx';

import { Typography } from '../Typography';

import './ProgressBar.scss';

export type ProgressBarColor = 'cyan' | 'blue' | 'amber' | 'coral';

export interface ProgressBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  value: number;
  max?: number;
  color?: ProgressBarColor;
  label: string;
  valueText?: string;
}

export const ProgressBar: FC<ProgressBarProps> = ({
  value,
  max = 100,
  color = 'cyan',
  label,
  valueText,
  className,
  ...props
}) => {
  const t = useTranslation();
  const safeMax = max > 0 ? max : 100;
  const clampedValue = Math.min(safeMax, Math.max(0, value));
  const percent = (clampedValue / safeMax) * 100;
  const text = valueText ?? t('common.progress.value', { value: clampedValue, max: safeMax });

  return (
    <div
      {...props}
      className={clsx('ui-progress', className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={clampedValue}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuetext={text}
    >
      <div className={clsx('ui-progress__fill', `ui-progress__fill--${color}`)} style={{ width: `${percent}%` }} />
      <Typography as="span" variant="caption" className="ui-progress__value">
        {text}
      </Typography>
    </div>
  );
};
