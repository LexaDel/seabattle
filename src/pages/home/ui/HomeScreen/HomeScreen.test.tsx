import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { HomeUser } from './HomeScreen';

import { ApiError } from '../../../../shared/api';
import { createDeferred, renderWithAuth } from '../../../../test/authTestUtils';
import { HomeScreen } from './HomeScreen';

const defaultProps = {
  user: null as HomeUser | null,
  restoreError: null as string | null,
  onLocalGame: vi.fn(),
  onAuth: vi.fn(),
  onLogout: vi.fn(),
  onResendVerification: vi.fn(async () => {}),
  onRetryRestore: vi.fn(async () => {}),
  onOnlineGame: vi.fn(),
  onProfile: vi.fn(),
};

function renderHome(overrides: Partial<typeof defaultProps> = {}) {
  const props = { ...defaultProps, ...overrides };
  renderWithAuth(<HomeScreen {...props} />);

  return props;
}

describe('HomeScreen', () => {
  it('offers a local game to a guest and locks online features', () => {
    const props = renderHome();

    expect(screen.getByRole('heading', { name: 'Морской бой' })).toBeTruthy();
    expect(screen.getByText('Гость')).toBeTruthy();
    expect(screen.getAllByText('Войдите в аккаунт')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Выйти' })).toBeNull();

    const localButton = screen.getByRole('button', { name: /Локальная игра/ }) as HTMLButtonElement;
    const onlineButton = screen.getByRole('button', { name: /Играть по сети/ }) as HTMLButtonElement;
    const profileButton = screen.getByRole('button', { name: /Профиль/ }) as HTMLButtonElement;

    expect(localButton.disabled).toBe(false);
    expect(onlineButton.disabled).toBe(true);
    expect(profileButton.disabled).toBe(true);
    expect(props.onLocalGame).not.toHaveBeenCalled();
  });

  it('opens the local game and the auth screen from the main menu', async () => {
    const user = userEvent.setup();
    const props = renderHome();

    await user.click(screen.getByRole('button', { name: /Локальная игра/ }));
    await user.click(screen.getByRole('button', { name: 'Войти / Зарегистрироваться' }));

    expect(props.onLocalGame).toHaveBeenCalledTimes(1);
    expect(props.onAuth).toHaveBeenCalledTimes(1);
  });

  it('asks an unverified user to confirm the email and allows logout', async () => {
    const user = userEvent.setup();
    const props = renderHome({ user: { displayName: 'Alice', emailVerified: false } });

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getAllByText('Подтвердите email')).toHaveLength(2);
    expect(screen.getByText('Подтвердите email, чтобы открыть сетевую игру и профиль.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Войти / Зарегистрироваться' })).toBeNull();

    const onlineButton = screen.getByRole('button', { name: /Играть по сети/ }) as HTMLButtonElement;
    const profileButton = screen.getByRole('button', { name: /Профиль/ }) as HTMLButtonElement;

    expect(onlineButton.disabled).toBe(true);
    expect(profileButton.disabled).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    expect(props.onLogout).toHaveBeenCalledTimes(1);
  });

  it('unlocks online features for a verified user', async () => {
    const user = userEvent.setup();
    const props = renderHome({ user: { displayName: 'Alice', emailVerified: true } });

    expect(screen.queryByText('Подтвердите email')).toBeNull();
    expect(screen.queryByText('Подтвердите email, чтобы открыть сетевую игру и профиль.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Войти / Зарегистрироваться' })).toBeNull();

    const onlineButton = screen.getByRole('button', { name: /Играть по сети/ }) as HTMLButtonElement;
    const profileButton = screen.getByRole('button', { name: /Профиль/ }) as HTMLButtonElement;

    expect(onlineButton.disabled).toBe(false);
    expect(profileButton.disabled).toBe(false);

    await user.click(onlineButton);
    await user.click(profileButton);

    expect(props.onOnlineGame).toHaveBeenCalledTimes(1);
    expect(props.onProfile).toHaveBeenCalledTimes(1);
  });

  it('resends the verification email and shows the result', async () => {
    const user = userEvent.setup();
    const deferred = createDeferred<void>();
    const onResendVerification = vi.fn(() => deferred.promise);
    renderHome({
      user: { displayName: 'Alice', emailVerified: false },
      onResendVerification,
    });

    await user.click(screen.getByRole('button', { name: 'Отправить письмо ещё раз' }));

    const pendingButton = screen.getByRole('button', { name: 'Отправляем…' }) as HTMLButtonElement;
    expect(pendingButton.disabled).toBe(true);

    deferred.resolve();

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('Письмо отправлено. Проверьте почту.');
    });
    expect(onResendVerification).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Отправить письмо ещё раз' })).toBeTruthy();
  });

  it('shows an error when resending the verification email fails', async () => {
    const user = userEvent.setup();
    renderHome({
      user: { displayName: 'Alice', emailVerified: false },
      onResendVerification: vi.fn(async () => {
        throw new ApiError('Too many requests', 429);
      }),
    });

    await user.click(screen.getByRole('button', { name: 'Отправить письмо ещё раз' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Слишком много запросов. Попробуйте позже.');
  });

  it('shows a session restore error and retries', async () => {
    const user = userEvent.setup();
    const onRetryRestore = vi.fn(async () => {});
    renderHome({ restoreError: 'Не удалось подключиться к серверу', onRetryRestore });

    expect(screen.getByRole('alert').textContent).toContain('Не удалось подключиться к серверу');

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(onRetryRestore).toHaveBeenCalledTimes(1);
  });
});
