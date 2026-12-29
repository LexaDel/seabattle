import { ApiError } from '@/shared/api';
import { createDeferred, LocaleSwitchButton, renderWithAuth, TEST_TOKENS, TEST_USER } from '@/test/authTestUtils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthLoginForm } from './AuthLoginForm';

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
  const onRegister = vi.fn();
  const onForgotPassword = vi.fn();

  renderWithAuth(<AuthLoginForm onSuccess={onSuccess} onRegister={onRegister} onForgotPassword={onForgotPassword} />);

  return { onSuccess, onRegister, onForgotPassword };
}

describe('AuthLoginForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('validates email and password before submitting', async () => {
    const user = userEvent.setup({ delay: null });
    renderForm();
    const submit = screen.getByRole('button', { name: 'Войти' });

    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите email');

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите корректный email');

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите пароль');
    expect(api.login).not.toHaveBeenCalled();
  });

  it('shows the pending state and logs in with remember me enabled by default', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    const deferred = createDeferred<{ user: typeof TEST_USER; tokens: typeof TEST_TOKENS }>();
    api.login.mockReturnValue(deferred.promise);

    await user.type(screen.getByLabelText('Email'), ' alice@example.com ');
    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    const pendingButton = screen.getByRole('button', { name: 'Входим…' }) as HTMLButtonElement;
    expect(pendingButton.disabled).toBe(true);

    deferred.resolve({ user: TEST_USER, tokens: TEST_TOKENS });

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    expect(api.login).toHaveBeenCalledWith({ email: 'alice@example.com', password: 'Password1!' });
    expect(window.localStorage.getItem('seabattle.auth.tokens')).toBe(JSON.stringify(TEST_TOKENS));
    expect(window.sessionStorage.getItem('seabattle.auth.tokens')).toBeNull();
  });

  it('stores tokens in sessionStorage when remember me is disabled', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    api.login.mockResolvedValue({ user: TEST_USER, tokens: TEST_TOKENS });

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.click(screen.getByRole('checkbox', { name: 'Запомнить меня' }));
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    expect(window.sessionStorage.getItem('seabattle.auth.tokens')).toBe(JSON.stringify(TEST_TOKENS));
    expect(window.localStorage.getItem('seabattle.auth.tokens')).toBeNull();
  });

  it('shows a translated login error', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    api.login.mockRejectedValue(new ApiError('Invalid email or password', 401));

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(screen.getByRole('alert').textContent).toBe('Неверный email или пароль');
    expect(screen.getByRole('button', { name: 'Войти' })).toBeTruthy();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('focuses email on mount, submits from keyboard, and allows retry after error', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();

    expect(document.activeElement).toBe(screen.getByLabelText('Email'));

    api.login.mockRejectedValueOnce(new ApiError('Invalid email or password', 401));

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'wrong{Enter}');

    expect(api.login).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toBe('Неверный email или пароль');

    api.login.mockResolvedValueOnce({ user: TEST_USER, tokens: TEST_TOKENS });
    await user.clear(screen.getByLabelText('Пароль'));
    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    expect(api.login).toHaveBeenCalledTimes(2);
  });

  it('navigates to registration and password recovery', async () => {
    const user = userEvent.setup({ delay: null });
    const { onRegister, onForgotPassword } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
    await user.click(screen.getByRole('button', { name: 'Забыли пароль?' }));

    expect(onRegister).toHaveBeenCalledTimes(1);
    expect(onForgotPassword).toHaveBeenCalledTimes(1);
  });

  it('re-renders a visible error in the new locale after switching language', async () => {
    const user = userEvent.setup({ delay: null });
    api.login.mockRejectedValue(new ApiError('Invalid email or password', 401));
    renderWithAuth(
      <>
        <LocaleSwitchButton locale="en" />
        <AuthLoginForm onSuccess={vi.fn()} onRegister={vi.fn()} onForgotPassword={vi.fn()} />
      </>,
    );

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Войти' }));
    expect(screen.getByRole('alert').textContent).toBe('Неверный email или пароль');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Invalid email or password');
    });
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });
});
