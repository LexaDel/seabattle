import type { FC } from 'react';

import { Typography } from '@/shared/ui';

import { useTheme } from '../../lib';

import './ThemeToggle.scss';

export const ThemeToggle: FC = () => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Светлая тема' : 'Тёмная тема';

  return (
    <button
      type="button"
      className="theme-toggle"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
      title={isDark ? 'Светлая тема' : 'Тёмная тема'}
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
