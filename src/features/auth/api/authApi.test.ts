import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock('../../../shared/api', () => ({
  apiRequest: api.apiRequest,
}));

import {
  forgotPassword,
  getMe,
  login,
  logout,
  refreshTokens,
  register,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
} from './authApi';

describe('authApi', () => {
  beforeEach(() => {
    api.apiRequest.mockReset();
    api.apiRequest.mockResolvedValue({ ok: true });
  });

  it('registers an account', async () => {
    const input = { email: 'alice@example.com', password: 'Password1!', displayName: 'Alice' };

    await register(input);

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/register', { method: 'POST', body: input });
  });

  it('logs in', async () => {
    const input = { email: 'alice@example.com', password: 'Password1!' };

    await login(input);

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/login', { method: 'POST', body: input });
  });

  it('refreshes tokens', async () => {
    await refreshTokens('refresh-1');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: 'refresh-1' },
    });
  });

  it('logs out', async () => {
    await logout('access-1', 'refresh-1');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/logout', {
      method: 'POST',
      body: { refreshToken: 'refresh-1' },
      accessToken: 'access-1',
    });
  });

  it('loads the current user', async () => {
    await getMe('access-1');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/me', { accessToken: 'access-1' });
  });

  it('resends the verification email', async () => {
    await resendVerificationEmail('access-1');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/resend-verification', {
      method: 'POST',
      accessToken: 'access-1',
    });
  });

  it('verifies an email', async () => {
    await verifyEmail('verify-token');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/verify-email', {
      method: 'POST',
      body: { token: 'verify-token' },
    });
  });

  it('requests a password reset', async () => {
    await forgotPassword('alice@example.com');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/forgot-password', {
      method: 'POST',
      body: { email: 'alice@example.com' },
    });
  });

  it('resets a password', async () => {
    await resetPassword('reset-token', 'NewPassword1!');

    expect(api.apiRequest).toHaveBeenCalledWith('/auth/reset-password', {
      method: 'POST',
      body: { token: 'reset-token', password: 'NewPassword1!' },
    });
  });
});
