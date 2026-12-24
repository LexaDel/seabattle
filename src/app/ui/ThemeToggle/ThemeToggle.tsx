import type { FC } from 'react';

import { Typography } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

import { useTheme } from '../../lib';

import './ThemeToggle.scss';

export const ThemeToggle: FC = () => {
  const t = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = t(isDark ? 'theme.label.light' : 'theme.label.dark');

  return (
    <button
      type="button"
      className="theme-toggle"
      role="switch"
      aria-checked={isDark}
      aria-label={t(isDark ? 'theme.toggle.toLight' : 'theme.toggle.toDark')}
      title={label}
      onClick={toggleTheme}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {isDark ? '☀️' : '🌙'}
      </span>
      <Typography as="span" variant="small" color="inherit" className="theme-toggle__label">
        {label}
      </Typography>
    </button>
  );
};
