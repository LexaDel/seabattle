import { renderWithAuth } from '@/test/authTestUtils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterScreen } from './RegisterScreen';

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

function renderScreen() {
  const onBack = vi.fn();
  const onLogin = vi.fn();

  renderWithAuth(<RegisterScreen onBack={onBack} onLogin={onLogin} />);

  return { onBack, onLogin };
}

describe('RegisterScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('shows a confirmation after registration and returns to login', async () => {
    const user = userEvent.setup({ delay: null });
    const { onLogin } = renderScreen();
    api.register.mockResolvedValue({ message: 'ok' });

    await user.type(screen.getByLabelText('Имя игрока'), 'Alice');
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.type(screen.getByLabelText('Повторите пароль'), 'Password1!');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(await screen.findByRole('heading', { name: 'Проверьте почту' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ко входу' }));

    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  it('returns to the main menu', async () => {
    const user = userEvent.setup({ delay: null });
    const { onBack } = renderScreen();

    await user.click(screen.getByRole('button', { name: '← На главную' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
