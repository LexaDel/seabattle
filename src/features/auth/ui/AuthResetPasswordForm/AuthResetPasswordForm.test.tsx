import { ApiError } from '@/shared/api';
import { LocaleSwitchButton, renderWithAuth } from '@/test/authTestUtils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthResetPasswordForm } from './AuthResetPasswordForm';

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

vi.mock('../../api/authApi', () => api);

function renderForm() {
  const onSuccess = vi.fn();
  const onLogin = vi.fn();

  renderWithAuth(<AuthResetPasswordForm token="reset-token" onSuccess={onSuccess} onLogin={onLogin} />);

  return { onSuccess, onLogin };
}

describe('AuthResetPasswordForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('validates the new password and confirmation', async () => {
    const user = userEvent.setup({ delay: null });
    renderForm();
    const submit = screen.getByRole('button', { name: 'Сохранить пароль' });

    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите пароль');

    await user.type(screen.getByLabelText('Новый пароль'), 'weakpass');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe(
      'Пароль должен содержать заглавную и строчную буквы, цифру и специальный символ',
    );

    await user.clear(screen.getByLabelText('Новый пароль'));
    await user.type(screen.getByLabelText('Новый пароль'), 'NewPassword1!');
    await user.type(screen.getByLabelText('Повторите пароль'), 'OtherPassword1!');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Пароли не совпадают');
    expect(api.resetPassword).not.toHaveBeenCalled();
  });

  it('resets the password and clears the session', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    api.resetPassword.mockResolvedValue({ message: 'ok' });

    await user.type(screen.getByLabelText('Новый пароль'), 'NewPassword1!');
    await user.type(screen.getByLabelText('Повторите пароль'), 'NewPassword1!');
    await user.click(screen.getByRole('button', { name: 'Сохранить пароль' }));

    expect(api.resetPassword).toHaveBeenCalledWith('reset-token', 'NewPassword1!');
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem('seabattle.auth.tokens')).toBeNull();
  });

  it('shows a translated reset-token error', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    api.resetPassword.mockRejectedValue(new ApiError('Invalid or expired password reset token', 400));

    await user.type(screen.getByLabelText('Новый пароль'), 'NewPassword1!');
    await user.type(screen.getByLabelText('Повторите пароль'), 'NewPassword1!');
    await user.click(screen.getByRole('button', { name: 'Сохранить пароль' }));

    expect(screen.getByRole('alert').textContent).toBe('Ссылка для сброса пароля недействительна или истекла.');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('returns to the login form', async () => {
    const user = userEvent.setup({ delay: null });
    const { onLogin } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Ко входу' }));

    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  it('re-renders a visible error in the new locale after switching language', async () => {
    const user = userEvent.setup({ delay: null });
    api.resetPassword.mockRejectedValue(new ApiError('Invalid or expired password reset token', 400));
    renderWithAuth(
      <>
        <LocaleSwitchButton locale="en" />
        <AuthResetPasswordForm token="reset-token" onSuccess={vi.fn()} onLogin={vi.fn()} />
      </>,
    );

    await user.type(screen.getByLabelText('Новый пароль'), 'NewPassword1!');
    await user.type(screen.getByLabelText('Повторите пароль'), 'NewPassword1!');
    await user.click(screen.getByRole('button', { name: 'Сохранить пароль' }));
    expect(screen.getByRole('alert').textContent).toBe('Ссылка для сброса пароля недействительна или истекла.');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Reset link is invalid or expired.');
    });
  });
});
