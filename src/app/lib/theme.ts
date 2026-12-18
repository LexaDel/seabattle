export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'mb-theme';

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getSavedTheme(): Theme | null {
  const storage = getStorage();

  if (storage === null) {
    return null;
  }

  try {
    const value = storage.getItem(STORAGE_KEY);

    if (value === 'dark' || value === 'light') {
      return value;
    }
  } catch {
    // Ignore storage access errors.
  }

  return null;
}

export function getSystemTheme(): Theme {
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  ) {
    return 'light';
  }

  return 'dark';
}

export function getInitialTheme(): Theme {
  return getSavedTheme() ?? getSystemTheme();
}

export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
}

export function saveTheme(theme: Theme): void {
  const storage = getStorage();

  if (storage === null) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage may be unavailable (private mode, quota); the visual state still works.
  }
}

export function setTheme(theme: Theme): void {
  applyTheme(theme);
  saveTheme(theme);
}

export function getCurrentTheme(): Theme {
  const attr = document.documentElement.getAttribute('data-theme');

  return attr === 'light' ? 'light' : 'dark';
}

export function toggleTheme(): Theme {
  const next = getCurrentTheme() === 'light' ? 'dark' : 'light';

  setTheme(next);

  return next;
}
