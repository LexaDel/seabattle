import type { FC } from 'react';

import { renderWithI18n } from '@/test/authTestUtils';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthScreen } from './AuthScreen';

interface LoginFormStubProps {
  onSuccess: () => void;
  onRegister: () => void;
  onForgotPassword: () => void;
}

interface ForgotFormStubProps {
  onSuccess: () => void;
  onLogin: () => void;
}

interface ResetFormStubProps {
  token: string;
  onSuccess: () => void;
  onLogin: () => void;
}

interface VerifyEmailStubProps {
  token: string;
  onLogin: () => void;
}

vi.mock('@/features/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/auth')>();

  return {
    ...actual,
    AuthLoginForm: (({ onSuccess, onRegister, onForgotPassword }: LoginFormStubProps) => (
      <div data-testid="login-form">
        <button type="button" onClick={onForgotPassword}>
          stub-forgot-password
        </button>
        <button type="button" onClick={onRegister}>
          stub-register
        </button>
        <button type="button" onClick={onSuccess}>
          stub-login-success
        </button>
      </div>
    )) satisfies FC<LoginFormStubProps>,
    AuthForgotPasswordForm: (({ onSuccess, onLogin }: ForgotFormStubProps) => (
      <div data-testid="forgot-form">
        <button type="button" onClick={onSuccess}>
          stub-forgot-success
        </button>
        <button type="button" onClick={onLogin}>
          stub-forgot-login
        </button>
      </div>
    )) satisfies FC<ForgotFormStubProps>,
    AuthResetPasswordForm: (({ token, onSuccess, onLogin }: ResetFormStubProps) => (
      <div data-testid="reset-form" data-token={token}>
        <button type="button" onClick={onSuccess}>
          stub-reset-success
        </button>
        <button type="button" onClick={onLogin}>
          stub-reset-login
        </button>
      </div>
    )) satisfies FC<ResetFormStubProps>,
    AuthVerifyEmail: (({ token, onLogin }: VerifyEmailStubProps) => (
      <div data-testid="verify-email" data-token={token}>
        <button type="button" onClick={onLogin}>
          stub-verify-login
        </button>
      </div>
    )) satisfies FC<VerifyEmailStubProps>,
  };
});

function renderScreen(initialMode?: 'login' | 'forgot-password' | 'reset-password' | 'verify-email', token?: string) {
  const onBack = vi.fn();
  const onRegister = vi.fn();

  renderWithI18n(<AuthScreen onBack={onBack} onRegister={onRegister} initialMode={initialMode} token={token} />);

  return { onBack, onRegister };
}

describe('AuthScreen', () => {
  it('renders login by default and wires back, register and login callbacks', async () => {
    const user = userEvent.setup({ delay: null });
    const { onBack, onRegister } = renderScreen();

    expect(screen.getByTestId('login-form')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'stub-register' }));
    expect(onRegister).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'stub-login-success' }));
    expect(onBack).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  it('opens forgot password modal from login and switches to sent notice and back', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen();

    await user.click(screen.getByRole('button', { name: 'stub-forgot-password' }));

    const dialog = screen.getByRole('dialog', { name: 'Восстановление пароля' });
    expect(within(dialog).getByTestId('forgot-form')).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: 'stub-forgot-success' }));
    expect(screen.getByRole('dialog', { name: 'Письмо отправлено' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Письмо отправлено' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ко входу' }));
    expect(screen.getByTestId('login-form')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes forgot password modal through form login callback and modal close button', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen();

    await user.click(screen.getByRole('button', { name: 'stub-forgot-password' }));
    await user.click(screen.getByRole('button', { name: 'stub-forgot-login' }));
    expect(screen.getByTestId('login-form')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'stub-forgot-password' }));
    await user.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(screen.getByTestId('login-form')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens forgot password modal directly in initial forgot-password mode', () => {
    renderScreen('forgot-password');

    expect(screen.getByRole('dialog', { name: 'Восстановление пароля' })).toBeTruthy();
    expect(screen.getByTestId('forgot-form')).toBeTruthy();
  });

  it('passes token to reset password form and handles reset completion flow', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('reset-password', 'reset-token');

    const dialog = screen.getByRole('dialog', { name: 'Новый пароль' });
    expect(screen.getByTestId('reset-form').getAttribute('data-token')).toBe('reset-token');

    await user.click(within(dialog).getByRole('button', { name: 'stub-reset-success' }));

    const successDialog = screen.getByRole('dialog', { name: 'Пароль обновлён' });
    await user.click(within(successDialog).getByRole('button', { name: 'Войти' }));

    expect(screen.getByTestId('login-form')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('returns to login from reset form via onLogin callback', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('reset-password', 'reset-token');

    await user.click(screen.getByRole('button', { name: 'stub-reset-login' }));

    expect(screen.getByTestId('login-form')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('reports a missing reset token in a modal without rendering the reset form', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('reset-password', '   ');

    expect(screen.getByRole('dialog', { name: 'Не удалось сбросить пароль' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('В ссылке нет токена для сброса пароля.');
    expect(screen.queryByTestId('reset-form')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ко входу' }));
    expect(screen.getByTestId('login-form')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders email verification with token instead of login and returns to login via onLogin', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('verify-email', 'verify-token');

    expect(screen.queryByTestId('login-form')).toBeNull();
    expect(screen.getByTestId('verify-email').getAttribute('data-token')).toBe('verify-token');

    await user.click(screen.getByRole('button', { name: 'stub-verify-login' }));
    expect(screen.getByTestId('login-form')).toBeTruthy();
  });

  it('calls onBack from layout while on email verification view', async () => {
    const user = userEvent.setup({ delay: null });
    const { onBack } = renderScreen('verify-email', 'verify-token');

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
