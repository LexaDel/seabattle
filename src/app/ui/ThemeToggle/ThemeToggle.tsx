import type { FC } from 'react';

import { useTheme } from '../../lib/useTheme';

export const ThemeToggle: FC = () => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Тёмная тема"
      onClick={toggleTheme}
    >
      <span aria-hidden="true">{isDark ? 'Тёмная' : 'Светлая'}</span>
    </button>
  );
};
