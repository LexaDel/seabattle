import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearTokens, loadTokens, saveTokens } from './authStorage';

const STORAGE_KEY = 'seabattle.auth.tokens';
const TOKENS = { accessToken: 'access-1', refreshToken: 'refresh-1' };

describe('authStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns null when nothing is stored', () => {
    expect(loadTokens()).toBeNull();
  });

  it('saves, loads and clears valid tokens', () => {
    saveTokens(TOKENS);

    expect(loadTokens()).toEqual(TOKENS);

    clearTokens();

    expect(loadTokens()).toBeNull();
  });

  it('stores tokens in sessionStorage when remember me is disabled', () => {
    saveTokens(TOKENS, false);

    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(TOKENS));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadTokens()).toEqual(TOKENS);
  });

  it('prefers localStorage and clears the other storage', () => {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(TOKENS));
    saveTokens(TOKENS, true);

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(TOKENS));
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('removes invalid JSON together with the stored key', () => {
    window.localStorage.setItem(STORAGE_KEY, '{invalid');

    expect(loadTokens()).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it.each([
    ['a non-object value', '"text"'],
    ['null', 'null'],
    ['an empty object', '{}'],
    ['an empty access token', JSON.stringify({ accessToken: '', refreshToken: 'refresh' })],
    ['a non-string refresh token', JSON.stringify({ accessToken: 'access', refreshToken: 1 })],
    ['an empty refresh token', JSON.stringify({ accessToken: 'access', refreshToken: '' })],
  ])('rejects %s', (_label, raw) => {
    window.localStorage.setItem(STORAGE_KEY, raw);

    expect(loadTokens()).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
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
      expect(loadTokens()).toBeNull();
      expect(() => saveTokens(TOKENS)).not.toThrow();
      expect(() => clearTokens()).not.toThrow();
    } finally {
      if (descriptor === undefined) {
        Reflect.deleteProperty(window, 'localStorage');
      } else {
        Object.defineProperty(window, 'localStorage', descriptor);
      }
    }
  });

  it('ignores getItem failures and removal failures during cleanup', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('read failed');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('remove failed');
    });

    expect(loadTokens()).toBeNull();
  });

  it('ignores setItem and removeItem failures', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('remove failed');
    });

    expect(() => saveTokens(TOKENS)).not.toThrow();
    expect(() => clearTokens()).not.toThrow();
  });
});
