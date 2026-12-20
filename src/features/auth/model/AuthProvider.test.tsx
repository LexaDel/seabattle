import type { ReactNode } from 'react';

import { ApiError } from '@/shared/api';
import {
  AuthTestProvider,
  createDeferred,
  seedAuthTokens,
  STORAGE_KEY,
  TEST_NEW_TOKENS,
  TEST_TOKENS,
  TEST_USER,
} from '@/test/authTestUtils';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthUser } from './types';

import { useAuth } from './useAuth';

const api = vi.hoisted(() => ({
  getMe: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  refreshTokens: vi.fn(),
  register: vi.fn(),
  resendVerificationEmail: vi.fn(),
  verifyEmail: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
}));

vi.mock('../api/authApi', () => api);

function wrapper({ children }: { children: ReactNode }) {
  return <AuthTestProvider>{children}</AuthTestProvider>;
}

function storeTokens(tokens = TEST_TOKENS): void {
  seedAuthTokens(tokens);
}

function storedTokens(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

async function loginByDefault(result: { current: ReturnType<typeof useAuth> }): Promise<void> {
  api.login.mockResolvedValue({ user: TEST_USER, tokens: TEST_TOKENS });

  await act(async () => {
    await result.current.login({ email: TEST_USER.email, password: 'Password1!' });
  });
}

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('starts as a guest without tokens', async () => {
    api.refreshTokens.mockResolvedValue(TEST_NEW_TOKENS);

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.status).toBe('guest');
    expect(result.current.user).toBeNull();
    expect(result.current.restoreError).toBeNull();

    await expect(result.current.refreshUser()).resolves.toBeNull();
    await expect(result.current.resendVerification()).rejects.toMatchObject({
      message: 'Unauthorized',
      status: 401,
    });

    await act(async () => {
      await result.current.logout();
      await result.current.retryRestore();
      result.current.clearSession();
    });

    expect(result.current.status).toBe('guest');
    expect(api.getMe).not.toHaveBeenCalled();
    expect(api.refreshTokens).not.toHaveBeenCalled();
  });

  it('logs in and logs out', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    api.login.mockResolvedValue({ user: TEST_USER, tokens: TEST_TOKENS });
    api.logout.mockResolvedValue({ message: 'Logged out successfully' });

    let loggedInUser: AuthUser | undefined;

    await act(async () => {
      loggedInUser = await result.current.login({ email: ' alice@example.com ', password: 'Password1!' });
    });

    expect(loggedInUser).toEqual(TEST_USER);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(TEST_USER);
    expect(storedTokens()).toBe(JSON.stringify(TEST_TOKENS));
    expect(api.login).toHaveBeenCalledWith({ email: ' alice@example.com ', password: 'Password1!' });

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.status).toBe('guest');
    expect(result.current.user).toBeNull();
    expect(storedTokens()).toBeNull();
    expect(api.logout).toHaveBeenCalledWith(TEST_TOKENS.accessToken, TEST_TOKENS.refreshToken);
  });

  it('keeps the guest state when login fails', async () => {
    api.login.mockRejectedValue(new ApiError('Invalid email or password', 401));
    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await expect(result.current.login({ email: TEST_USER.email, password: 'wrong' })).rejects.toMatchObject({
        message: 'Invalid email or password',
        status: 401,
      });
    });

    expect(result.current.status).toBe('guest');
    expect(storedTokens()).toBeNull();
  });

  it('restores a session from stored tokens', async () => {
    storeTokens();
    api.getMe.mockResolvedValue(TEST_USER);

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.status).toBe('loading');

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated');
    });

    expect(result.current.user).toEqual(TEST_USER);
    expect(api.getMe).toHaveBeenCalledWith(TEST_TOKENS.accessToken);
    expect(storedTokens()).toBe(JSON.stringify(TEST_TOKENS));
  });

  it('refreshes tokens when the stored access token is expired', async () => {
    storeTokens();
    api.getMe.mockRejectedValueOnce(new ApiError('Unauthorized', 401)).mockResolvedValueOnce(TEST_USER);
    api.refreshTokens.mockResolvedValue(TEST_NEW_TOKENS);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated');
    });

    expect(api.getMe).toHaveBeenNthCalledWith(1, TEST_TOKENS.accessToken);
    expect(api.getMe).toHaveBeenNthCalledWith(2, TEST_NEW_TOKENS.accessToken);
    expect(api.refreshTokens).toHaveBeenCalledWith(TEST_TOKENS.refreshToken);
    expect(storedTokens()).toBe(JSON.stringify(TEST_NEW_TOKENS));
  });

  it('clears tokens when refresh is rejected', async () => {
    storeTokens();
    api.getMe.mockRejectedValue(new ApiError('Unauthorized', 401));
    api.refreshTokens.mockRejectedValue(new ApiError('Invalid or expired refresh token', 401));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe('guest');
    });

    expect(result.current.restoreError).toBeNull();
    expect(storedTokens()).toBeNull();
    expect(api.getMe).toHaveBeenCalledTimes(1);
  });

  it('keeps tokens and exposes an error when session restore fails over the network', async () => {
    storeTokens();
    api.getMe
      .mockRejectedValueOnce(new ApiError('Не удалось подключиться к серверу', 0))
      .mockResolvedValueOnce(TEST_USER);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe('guest');
    });

    expect(result.current.restoreError).toBe('Не удалось подключиться к серверу');
    expect(storedTokens()).toBe(JSON.stringify(TEST_TOKENS));

    await act(async () => {
      await result.current.retryRestore();
    });

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated');
    });
    expect(result.current.user).toEqual(TEST_USER);
    expect(result.current.restoreError).toBeNull();
  });

  it('keeps tokens when refreshing during restore fails over the network', async () => {
    storeTokens();
    api.getMe.mockRejectedValue(new ApiError('Unauthorized', 401));
    api.refreshTokens.mockRejectedValue(new ApiError('Service unavailable', 503));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe('guest');
    });

    expect(result.current.restoreError).toBe('Сервис временно недоступен. Попробуйте позже.');
    expect(storedTokens()).toBe(JSON.stringify(TEST_TOKENS));
  });

  it('retries restore using tokens found in storage', async () => {
    api.getMe.mockResolvedValue(TEST_USER);
    const { result } = renderHook(() => useAuth(), { wrapper });

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(TEST_TOKENS));

    await act(async () => {
      await result.current.retryRestore();
    });

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated');
    });
    expect(result.current.user).toEqual(TEST_USER);
  });

  it('cancels session restore when unmounted', async () => {
    const deferred = createDeferred<AuthUser>();
    api.getMe.mockReturnValue(deferred.promise);
    storeTokens();

    const { unmount } = renderHook(() => useAuth(), { wrapper });
    unmount();

    await act(async () => {
      deferred.resolve(TEST_USER);
      await Promise.resolve();
    });

    expect(api.getMe).toHaveBeenCalledTimes(1);
  });

  it('refreshes the current user', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    const updatedUser = { ...TEST_USER, displayName: 'Alice Updated' };
    api.getMe.mockResolvedValue(updatedUser);

    let refreshedUser: AuthUser | null = null;

    await act(async () => {
      refreshedUser = await result.current.refreshUser();
    });

    expect(refreshedUser).toEqual(updatedUser);

    await waitFor(() => {
      expect(result.current.user).toEqual(updatedUser);
    });
    expect(api.getMe).toHaveBeenCalledWith(TEST_TOKENS.accessToken);
  });

  it('refreshes tokens when an authenticated request receives 401', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.getMe.mockRejectedValueOnce(new ApiError('Unauthorized', 401)).mockResolvedValueOnce(TEST_USER);
    api.refreshTokens.mockResolvedValue(TEST_NEW_TOKENS);

    await act(async () => {
      await result.current.refreshUser();
    });

    expect(api.refreshTokens).toHaveBeenCalledWith(TEST_TOKENS.refreshToken);
    expect(api.getMe).toHaveBeenNthCalledWith(1, TEST_TOKENS.accessToken);
    expect(api.getMe).toHaveBeenNthCalledWith(2, TEST_NEW_TOKENS.accessToken);
    expect(storedTokens()).toBe(JSON.stringify(TEST_NEW_TOKENS));
    expect(result.current.status).toBe('authenticated');
  });

  it('clears the session when refreshing tokens for an authenticated request fails with 401', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.getMe.mockRejectedValue(new ApiError('Unauthorized', 401));
    api.refreshTokens.mockRejectedValue(new ApiError('Invalid or expired refresh token', 401));

    await act(async () => {
      await expect(result.current.refreshUser()).rejects.toMatchObject({ status: 401 });
    });

    expect(result.current.status).toBe('guest');
    expect(result.current.user).toBeNull();
    expect(storedTokens()).toBeNull();
  });

  it('does not refresh tokens for non-401 request failures', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.getMe
      .mockRejectedValueOnce(new Error('network failed'))
      .mockRejectedValueOnce(new ApiError('Server error', 500));

    await act(async () => {
      await expect(result.current.refreshUser()).rejects.toThrow('network failed');
      await expect(result.current.refreshUser()).rejects.toMatchObject({ message: 'Server error' });
    });

    expect(api.refreshTokens).not.toHaveBeenCalled();
    expect(result.current.status).toBe('authenticated');
  });

  it('resends the verification email', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.resendVerificationEmail.mockResolvedValue({ message: 'Email sent' });

    await act(async () => {
      await result.current.resendVerification();
    });

    expect(api.resendVerificationEmail).toHaveBeenCalledWith(TEST_TOKENS.accessToken);
  });

  it('ignores non-401 logout failures after clearing the local session', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.logout.mockRejectedValueOnce(new Error('network failed'));

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.status).toBe('guest');
    expect(storedTokens()).toBeNull();
    expect(api.refreshTokens).not.toHaveBeenCalled();

    await loginByDefault(result);
    api.logout.mockRejectedValueOnce(new ApiError('Server error', 500));

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.status).toBe('guest');
    expect(api.refreshTokens).not.toHaveBeenCalled();
  });

  it('refreshes tokens and retries logout after a 401', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.logout
      .mockRejectedValueOnce(new ApiError('Unauthorized', 401))
      .mockResolvedValueOnce({ message: 'Logged out successfully' });
    api.refreshTokens.mockResolvedValue(TEST_NEW_TOKENS);

    await act(async () => {
      await result.current.logout();
    });

    expect(api.logout).toHaveBeenNthCalledWith(1, TEST_TOKENS.accessToken, TEST_TOKENS.refreshToken);
    expect(api.logout).toHaveBeenNthCalledWith(2, TEST_NEW_TOKENS.accessToken, TEST_NEW_TOKENS.refreshToken);
    expect(result.current.status).toBe('guest');
    expect(storedTokens()).toBeNull();
  });

  it('ignores failures while trying to refresh tokens for logout', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.logout.mockRejectedValue(new ApiError('Unauthorized', 401));
    api.refreshTokens.mockRejectedValue(new ApiError('Unauthorized', 401));

    await act(async () => {
      await expect(result.current.logout()).resolves.toBeUndefined();
    });

    expect(result.current.status).toBe('guest');
    expect(storedTokens()).toBeNull();
  });

  it('ignores a failed retry of logout after a successful token refresh', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);
    api.logout.mockRejectedValue(new ApiError('Unauthorized', 401));
    api.refreshTokens.mockResolvedValue(TEST_NEW_TOKENS);

    await act(async () => {
      await expect(result.current.logout()).resolves.toBeUndefined();
    });

    expect(api.logout).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('guest');
  });

  it('clears the session on demand', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await loginByDefault(result);

    act(() => {
      result.current.clearSession();
    });

    expect(result.current.status).toBe('guest');
    expect(result.current.user).toBeNull();
    expect(storedTokens()).toBeNull();
  });
});
