import { ApiError } from '@/shared/api';
import { LocaleSwitchButton, renderWithAuth } from '@/test/authTestUtils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthRegisterForm } from './AuthRegisterForm';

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

  renderWithAuth(<AuthRegisterForm onSuccess={onSuccess} onLogin={onLogin} />);

  return { onSuccess, onLogin };
}

async function fillValidForm(
  user: ReturnType<typeof userEvent.setup>,
  password = 'Password1!',
  confirmPassword = 'Password1!',
): Promise<void> {
  await user.type(screen.getByLabelText('Имя игрока'), '  Alice   Smith  ');
  await user.type(screen.getByLabelText('Email'), ' alice@example.com ');
  await user.type(screen.getByLabelText('Пароль'), password);
  await user.type(screen.getByLabelText('Повторите пароль'), confirmPassword);
}

describe('AuthRegisterForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('validates display name, email, password and confirmation', { timeout: 15000 }, async () => {
    const user = userEvent.setup({ delay: null });
    renderForm();
    const submit = screen.getByRole('button', { name: 'Зарегистрироваться' });

    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите имя игрока');

    await user.type(screen.getByLabelText('Имя игрока'), 'Alice');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите email');

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите пароль');

    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.type(screen.getByLabelText('Повторите пароль'), 'Password2!');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Пароли не совпадают');
    expect(api.register).not.toHaveBeenCalled();
  });

  it('registers an account with normalized data', { timeout: 15000 }, async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    api.register.mockResolvedValue({ message: 'ok' });

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(api.register).toHaveBeenCalledWith({
      displayName: 'Alice Smith',
      email: 'alice@example.com',
      password: 'Password1!',
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('shows a registration error', { timeout: 15000 }, async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    api.register.mockRejectedValue(new ApiError('Too many requests', 429));

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(screen.getByRole('alert').textContent).toBe('Слишком много запросов. Попробуйте позже.');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('opens the login form', async () => {
    const user = userEvent.setup({ delay: null });
    const { onLogin } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Уже есть аккаунт? Войти' }));

    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  it('re-renders a visible error in the new locale after switching language', { timeout: 15000 }, async () => {
    const user = userEvent.setup({ delay: null });
    api.register.mockRejectedValue(new ApiError('Too many requests', 429));
    renderWithAuth(
      <>
        <LocaleSwitchButton locale="en" />
        <AuthRegisterForm onSuccess={vi.fn()} onLogin={vi.fn()} />
      </>,
    );

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
    expect(screen.getByRole('alert').textContent).toBe('Слишком много запросов. Попробуйте позже.');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Too many requests. Please try later.');
    });
  });
});
