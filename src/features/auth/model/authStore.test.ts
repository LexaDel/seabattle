import { describe, expect, it } from 'vitest';

import { STORAGE_KEY, TEST_TOKENS } from '../../../test/authTestUtils';
import { getAuthTokens, useAuthStore } from './authStore';

describe('authStore', () => {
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
});
