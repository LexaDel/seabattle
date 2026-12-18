import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyTheme,
  getCurrentTheme,
  getInitialTheme,
  getSavedTheme,
  getSystemTheme,
  saveTheme,
  setTheme,
  toggleTheme,
} from './theme';

const STORAGE_KEY = 'mb-theme';

function setMatchMedia(matchesLight: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: matchesLight && query.includes('light'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('theme', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    setMatchMedia(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getSavedTheme', () => {
    it('returns the stored theme when it is valid', () => {
      window.localStorage.setItem(STORAGE_KEY, 'light');

      expect(getSavedTheme()).toBe('light');
    });

    it('returns null for an invalid stored value', () => {
      window.localStorage.setItem(STORAGE_KEY, 'auto');

      expect(getSavedTheme()).toBeNull();
    });

    it('returns null when nothing is stored', () => {
      expect(getSavedTheme()).toBeNull();
    });

    it('returns null when localStorage is inaccessible', () => {
      const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');

      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: () => {
          throw new Error('Storage is disabled');
        },
      });

      try {
        expect(getSavedTheme()).toBeNull();
      } finally {
        if (descriptor === undefined) {
          Reflect.deleteProperty(window, 'localStorage');
        } else {
          Object.defineProperty(window, 'localStorage', descriptor);
        }
      }
    });
  });

  describe('getSystemTheme', () => {
    it('returns light when prefers-color-scheme is light', () => {
      setMatchMedia(true);

      expect(getSystemTheme()).toBe('light');
    });

    it('returns dark when prefers-color-scheme is not light', () => {
      setMatchMedia(false);

      expect(getSystemTheme()).toBe('dark');
    });
  });

  describe('getInitialTheme', () => {
    it('prefers the saved theme over the system theme', () => {
      setMatchMedia(true);
      window.localStorage.setItem(STORAGE_KEY, 'dark');

      expect(getInitialTheme()).toBe('dark');
    });

    it('falls back to the system theme when nothing is saved', () => {
      setMatchMedia(true);

      expect(getInitialTheme()).toBe('light');
    });

    it('falls back to dark when nothing is saved and system preference is unavailable', () => {
      setMatchMedia(false);

      expect(getInitialTheme()).toBe('dark');
    });
  });

  describe('applyTheme', () => {
    it('sets data-theme on the root element', () => {
      applyTheme('light');

      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    });
  });

  describe('saveTheme', () => {
    it('persists the theme in localStorage', () => {
      saveTheme('light');

      expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
    });

    it('does not throw when localStorage is inaccessible', () => {
      const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');

      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: () => {
          throw new Error('Storage is disabled');
        },
      });

      try {
        expect(() => saveTheme('dark')).not.toThrow();
      } finally {
        if (descriptor === undefined) {
          Reflect.deleteProperty(window, 'localStorage');
        } else {
          Object.defineProperty(window, 'localStorage', descriptor);
        }
      }
    });

    it('ignores setItem failures', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota exceeded');
      });

      expect(() => saveTheme('dark')).not.toThrow();
    });
  });

  describe('setTheme', () => {
    it('applies and saves the theme', () => {
      setTheme('light');

      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
    });
  });

  describe('getCurrentTheme', () => {
    it('returns dark by default when data-theme is missing', () => {
      expect(getCurrentTheme()).toBe('dark');
    });

    it('returns the current data-theme value', () => {
      document.documentElement.setAttribute('data-theme', 'light');

      expect(getCurrentTheme()).toBe('light');
    });
  });

  describe('toggleTheme', () => {
    it('switches from dark to light', () => {
      document.documentElement.setAttribute('data-theme', 'dark');

      expect(toggleTheme()).toBe('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
    });

    it('switches from light to dark', () => {
      document.documentElement.setAttribute('data-theme', 'light');

      expect(toggleTheme()).toBe('dark');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
    });
  });
});
