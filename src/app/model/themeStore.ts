import { create } from 'zustand';

import type { Theme } from '../lib/theme';

import { applyTheme, getInitialTheme, saveTheme } from '../lib/theme';

interface ThemeStoreState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeStoreState>()((set, get) => ({
  theme: 'dark',
  setTheme: (theme) => {
    applyTheme(theme);
    saveTheme(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';

    get().setTheme(next);
  },
}));

export function getTheme(): Theme {
  return useThemeStore.getState().theme;
}

export function initTheme(): void {
  const theme = getInitialTheme();

  applyTheme(theme);
  useThemeStore.setState({ theme });
}
