import { ApiError } from '@/shared/api';
import { createDeferred, LocaleSwitchButton, renderWithQuery } from '@/test/authTestUtils';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthVerifyEmail } from './AuthVerifyEmail';

const api = vi.hoisted(() => ({
  verifyEmail: vi.fn(),
}));

const auth = vi.hoisted(() => ({
  refreshUser: vi.fn(),
}));

vi.mock('../../api/authApi', () => api);
vi.mock('../../model/useAuth', () => ({ useAuth: () => auth }));

describe('AuthVerifyEmail', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('reports a missing token', async () => {
    const user = userEvent.setup({ delay: null });
    const onLogin = vi.fn();
    renderWithQuery(<AuthVerifyEmail token="   " onLogin={onLogin} />);

    expect(screen.getByRole('heading', { name: 'Не удалось подтвердить email' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('В ссылке нет токена подтверждения.');
    expect(api.verifyEmail).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  it('shows loading and then succeeds even if refreshing the user fails', async () => {
    const deferred = createDeferred<{ message: string }>();
    api.verifyEmail.mockReturnValue(deferred.promise);
    auth.refreshUser.mockRejectedValue(new Error('network'));

    renderWithQuery(<AuthVerifyEmail token="verify-token" onLogin={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Подтверждение email' })).toBeTruthy();
    expect(screen.getByText('Подтверждаем email…')).toBeTruthy();

    deferred.resolve({ message: 'ok' });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Email подтверждён' })).toBeTruthy();
    });
    expect(api.verifyEmail).toHaveBeenCalledWith('verify-token');
    expect(auth.refreshUser).toHaveBeenCalledTimes(1);
  });

  it('refreshes the current user after verification', async () => {
    api.verifyEmail.mockResolvedValue({ message: 'ok' });
    auth.refreshUser.mockResolvedValue({
      id: '1',
      email: 'alice@example.com',
      displayName: 'Alice',
      emailVerified: true,
    });

    renderWithQuery(<AuthVerifyEmail token="verify-token" onLogin={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Email подтверждён' })).toBeTruthy();
    });
  });

  it('shows a translated error for an invalid token', async () => {
    api.verifyEmail.mockRejectedValue(new ApiError('Invalid or expired verification token', 400));

    renderWithQuery(<AuthVerifyEmail token="bad-token" onLogin={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Не удалось подтвердить email' })).toBeTruthy();
    });
    expect(screen.getByRole('alert').textContent).toBe('Ссылка подтверждения недействительна или истекла.');
  });

  it('ignores a resolved request after unmounting', async () => {
    const deferred = createDeferred<{ message: string }>();
    api.verifyEmail.mockReturnValue(deferred.promise);

    const { unmount } = renderWithQuery(<AuthVerifyEmail token="verify-token" onLogin={vi.fn()} />);
    unmount();

    await act(async () => {
      deferred.resolve({ message: 'ok' });
      await Promise.resolve();
    });

    expect(api.verifyEmail).toHaveBeenCalledTimes(1);
  });

  it('re-renders a visible error in the new locale after switching language', async () => {
    const user = userEvent.setup({ delay: null });
    api.verifyEmail.mockRejectedValue(new ApiError('Invalid or expired verification token', 400));
    renderWithQuery(
      <>
        <LocaleSwitchButton locale="en" />
        <AuthVerifyEmail token="bad-token" onLogin={vi.fn()} />
      </>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Не удалось подтвердить email' })).toBeTruthy();
    });
    expect(screen.getByRole('alert').textContent).toBe('Ссылка подтверждения недействительна или истекла.');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Could not verify email' })).toBeTruthy();
    });
    expect(screen.getByRole('alert').textContent).toBe('Verification link is invalid or expired.');
  });
});
