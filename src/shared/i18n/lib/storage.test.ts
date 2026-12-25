import { afterEach, describe, expect, it, vi } from 'vitest';

import { LOCALE_STORAGE_KEY } from '../config';
import { clearLocalePreference, loadLocalePreference, saveLocalePreference } from './storage';

describe('i18n storage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('loads saved preference', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en');
    expect(loadLocalePreference()).toBe('en');
  });

  it('returns system for missing or invalid value', () => {
    expect(loadLocalePreference()).toBe('system');
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'fr');
    expect(loadLocalePreference()).toBe('system');
  });

  it('saves and clears preference', () => {
    saveLocalePreference('ru');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('ru');

    clearLocalePreference();
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull();
  });

  it('falls back safely when storage is unavailable', () => {
    const getItem = vi.fn(() => {
      throw new Error('blocked');
    });
    const setItem = vi.fn(() => {
      throw new Error('blocked');
    });
    const removeItem = vi.fn(() => {
      throw new Error('blocked');
    });

    vi.spyOn(window, 'localStorage', 'get').mockReturnValue({
      getItem,
      setItem,
      removeItem,
    } as unknown as Storage);

    expect(loadLocalePreference()).toBe('system');
    expect(() => saveLocalePreference('en')).not.toThrow();
    expect(() => clearLocalePreference()).not.toThrow();
  });
});
