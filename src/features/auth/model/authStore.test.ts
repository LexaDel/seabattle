import { STORAGE_KEY, TEST_NEW_TOKENS, TEST_TOKENS } from '@/test/authTestUtils';
import { beforeEach, describe, expect, it } from 'vitest';

import { getAuthTokens, useAuthStore } from './authStore';

describe('authStore', () => {
  beforeEach(() => {
    useAuthStore.getState().clearTokens();
  });

  it('stores tokens in memory and localStorage', () => {
    useAuthStore.getState().setTokens(TEST_TOKENS);

    expect(getAuthTokens()).toEqual(TEST_TOKENS);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(TEST_TOKENS));
  });

  it('clears tokens from memory and localStorage', () => {
    useAuthStore.getState().setTokens(TEST_TOKENS);

    useAuthStore.getState().clearTokens();

    expect(getAuthTokens()).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clears in-memory tokens when another tab removes shared localStorage tokens on logout', () => {
    useAuthStore.getState().setTokens(TEST_TOKENS, true);

    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(
      new StorageEvent('storage', { key: STORAGE_KEY, newValue: null, storageArea: window.localStorage }),
    );

    expect(getAuthTokens()).toBeNull();
  });

  it('syncs new shared tokens from another tab and ignores sessionStorage or malformed events', () => {
    useAuthStore.getState().setTokens(TEST_TOKENS, true);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify(TEST_TOKENS),
        storageArea: window.sessionStorage,
      }),
    );
    expect(getAuthTokens()).toEqual(TEST_TOKENS);

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(TEST_NEW_TOKENS));
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify(TEST_NEW_TOKENS),
        storageArea: window.localStorage,
      }),
    );
    expect(getAuthTokens()).toEqual(TEST_NEW_TOKENS);

    window.localStorage.setItem(STORAGE_KEY, 'not-json');
    window.dispatchEvent(
      new StorageEvent('storage', { key: STORAGE_KEY, newValue: 'not-json', storageArea: window.localStorage }),
    );
    expect(getAuthTokens()).toBeNull();
  });
});
