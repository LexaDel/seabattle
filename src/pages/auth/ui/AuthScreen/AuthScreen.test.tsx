import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../../../shared/api';
import { renderWithAuth } from '../../../../test/authTestUtils';
import { AuthScreen } from './AuthScreen';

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

vi.mock('../../../../features/auth/api/authApi', () => api);

function renderScreen(initialMode?: 'login' | 'forgot-password' | 'reset-password' | 'verify-email', token?: string) {
  const onBack = vi.fn();
  const onRegister = vi.fn();

  renderWithAuth(<AuthScreen onBack={onBack} onRegister={onRegister} initialMode={initialMode} token={token} />);

  return { onBack, onRegister };
}

describe('AuthScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('opens the registration page and returns to the main menu', async () => {
    const user = userEvent.setup();
    const { onBack, onRegister } = renderScreen();

    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
    expect(onRegister).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('requests a password reset in a modal and returns to login', async () => {
    const user = userEvent.setup();
    renderScreen();
    api.forgotPassword.mockResolvedValue({ message: 'ok' });

    await user.click(screen.getByRole('button', { name: 'Забыли пароль?' }));

    const dialog = screen.getByRole('dialog', { name: 'Восстановление пароля' });
    expect(dialog).toBeTruthy();

    await user.type(within(dialog).getByLabelText('Email'), 'alice@example.com');
    await user.click(screen.getByRole('button', { name: 'Отправить ссылку' }));

    expect(await screen.findByRole('heading', { name: 'Письмо отправлено' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ко входу' }));

    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('resets the password by token in a modal and returns to login', async () => {
    const user = userEvent.setup();
    renderScreen('reset-password', 'reset-token');
    api.resetPassword.mockResolvedValue({ message: 'ok' });

    const dialog = screen.getByRole('dialog', { name: 'Новый пароль' });
    expect(dialog).toBeTruthy();

    await user.type(within(dialog).getByLabelText('Новый пароль'), 'NewPassword1!');
    await user.type(within(dialog).getByLabelText('Повторите пароль'), 'NewPassword1!');
    await user.click(screen.getByRole('button', { name: 'Сохранить пароль' }));

    expect(await screen.findByRole('heading', { name: 'Пароль обновлён' })).toBeTruthy();
    expect(api.resetPassword).toHaveBeenCalledWith('reset-token', 'NewPassword1!');

    const successDialog = screen.getByRole('dialog', { name: 'Пароль обновлён' });
    await user.click(within(successDialog).getByRole('button', { name: 'Войти' }));

    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('reports a missing reset token in a modal', async () => {
    const user = userEvent.setup();
    renderScreen('reset-password', '   ');

    expect(screen.getByRole('dialog', { name: 'Не удалось сбросить пароль' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('В ссылке нет токена для сброса пароля.');

    await user.click(screen.getByRole('button', { name: 'Ко входу' }));

    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('confirms an email by token', async () => {
    const user = userEvent.setup();
    api.verifyEmail.mockResolvedValue({ message: 'ok' });
    const { onBack } = renderScreen('verify-email', 'verify-token');

    expect(screen.getByRole('heading', { name: 'Подтверждение email' })).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Email подтверждён' })).toBeTruthy();
    });
    expect(api.verifyEmail).toHaveBeenCalledWith('verify-token');

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('returns to login after a failed email confirmation', async () => {
    const user = userEvent.setup();
    api.verifyEmail.mockRejectedValue(new ApiError('Invalid or expired verification token', 400));
    renderScreen('verify-email', 'bad-token');

    expect(await screen.findByRole('heading', { name: 'Не удалось подтвердить email' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Ссылка подтверждения недействительна или истекла.');

    await user.click(screen.getByRole('button', { name: 'Войти' }));
    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();
  });
});
