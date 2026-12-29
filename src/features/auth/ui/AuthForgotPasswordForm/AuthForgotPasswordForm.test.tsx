import { ApiError } from '@/shared/api';
import { LocaleSwitchButton, renderWithAuth } from '@/test/authTestUtils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthForgotPasswordForm } from './AuthForgotPasswordForm';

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

  renderWithAuth(<AuthForgotPasswordForm onSuccess={onSuccess} onLogin={onLogin} />);

  return { onSuccess, onLogin };
}

describe('AuthForgotPasswordForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('validates the email and requests a reset link', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    const submit = screen.getByRole('button', { name: 'Отправить ссылку' });

    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите email');

    await user.type(screen.getByLabelText('Email'), 'bad-email');
    await user.click(submit);
    expect(screen.getByRole('alert').textContent).toBe('Введите корректный email');

    api.forgotPassword.mockResolvedValue({ message: 'sent' });
    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), ' alice@example.com ');
    await user.click(submit);

    expect(api.forgotPassword).toHaveBeenCalledWith('alice@example.com');
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('shows a request error', async () => {
    const user = userEvent.setup({ delay: null });
    const { onSuccess } = renderForm();
    api.forgotPassword.mockRejectedValue(new ApiError('Too many requests', 429));

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.click(screen.getByRole('button', { name: 'Отправить ссылку' }));

    expect(screen.getByRole('alert').textContent).toBe('Слишком много запросов. Попробуйте позже.');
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
    api.forgotPassword.mockRejectedValue(new ApiError('Too many requests', 429));
    renderWithAuth(
      <>
        <LocaleSwitchButton locale="en" />
        <AuthForgotPasswordForm onSuccess={vi.fn()} onLogin={vi.fn()} />
      </>,
    );

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.click(screen.getByRole('button', { name: 'Отправить ссылку' }));
    expect(screen.getByRole('alert').textContent).toBe('Слишком много запросов. Попробуйте позже.');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Too many requests. Please try later.');
    });
  });
});
