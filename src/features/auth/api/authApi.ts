import type { AuthSession, AuthTokens, AuthUser, LoginInput, RegisterInput } from '../model/types';

import { apiRequest } from '../../../shared/api';

export function register(input: RegisterInput): Promise<{ message: string }> {
  return apiRequest('/auth/register', { method: 'POST', body: input });
}

export function login(input: LoginInput): Promise<AuthSession> {
  return apiRequest('/auth/login', { method: 'POST', body: input });
}

export function refreshTokens(refreshToken: string): Promise<AuthTokens> {
  return apiRequest('/auth/refresh', { method: 'POST', body: { refreshToken } });
}

export function logout(accessToken: string, refreshToken: string): Promise<{ message: string }> {
  return apiRequest('/auth/logout', {
    method: 'POST',
    body: { refreshToken },
    accessToken,
  });
}

export function getMe(accessToken: string): Promise<AuthUser> {
  return apiRequest('/auth/me', { accessToken });
}

export function resendVerificationEmail(accessToken: string): Promise<{ message: string }> {
  return apiRequest('/auth/resend-verification', { method: 'POST', accessToken });
}

export function verifyEmail(token: string): Promise<{ message: string }> {
  return apiRequest('/auth/verify-email', { method: 'POST', body: { token } });
}

export function forgotPassword(email: string): Promise<{ message: string }> {
  return apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
}

export function resetPassword(token: string, password: string): Promise<{ message: string }> {
  return apiRequest('/auth/reset-password', { method: 'POST', body: { token, password } });
}
