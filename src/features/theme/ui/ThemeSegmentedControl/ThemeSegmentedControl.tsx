import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { SegmentedControl } from '@/shared/ui';

export type ThemeValue = 'dark' | 'light';

export interface ThemeSegmentedControlProps {
  theme: ThemeValue;
  onChange: (theme: ThemeValue) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const ThemeSegmentedControl: FC<ThemeSegmentedControlProps> = ({ theme, onChange, size = 'md', className }) => {
  const t = useTranslation();

  return (
    <SegmentedControl
      values={[
        { value: 'dark', label: t('theme.dark') },
        { value: 'light', label: t('theme.light') },
      ]}
      activeValue={theme}
      onChange={onChange}
      size={size}
      className={className}
    />
  );
};
