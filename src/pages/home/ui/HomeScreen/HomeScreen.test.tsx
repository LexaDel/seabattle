import { ApiError } from '@/shared/api';
import { createDeferred, renderWithAuth } from '@/test/authTestUtils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { HomeUser } from './HomeScreen';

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
};

function renderHome(overrides: Partial<typeof defaultProps> = {}) {
  const props = { ...defaultProps, ...overrides };
  renderWithAuth(<HomeScreen {...props} />);

  return props;
}

describe('HomeScreen', () => {
  it('offers a local game to a guest and locks online features', () => {
    renderHome();

    expect(screen.getByRole('heading', { name: 'Играть' })).toBeTruthy();

    expect(screen.getAllByText('Войдите в аккаунт')).toHaveLength(1);

    const localButton = screen.getByRole('button', { name: /Локальная игра/ }) as HTMLButtonElement;
    const onlineButton = screen.getByRole('button', { name: /Играть по сети/ }) as HTMLButtonElement;
    expect(localButton.disabled).toBe(false);
    expect(onlineButton.disabled).toBe(true);
  });

  it('opens the local game from the main menu', async () => {
    const user = userEvent.setup();
    const props = renderHome();

    await user.click(screen.getByRole('button', { name: /Локальная игра/ }));

    expect(props.onLocalGame).toHaveBeenCalledTimes(1);
  });

  it('asks an unverified user to confirm the email', () => {
    renderHome({ user: { displayName: 'Alice', emailVerified: false } });

    expect(screen.getAllByText('Подтвердите email')).toHaveLength(1);
    expect(screen.getByText('Подтвердите email, чтобы открыть сетевую игру и профиль.')).toBeTruthy();

    const onlineButton = screen.getByRole('button', { name: /Играть по сети/ }) as HTMLButtonElement;
    expect(onlineButton.disabled).toBe(true);
  });

  it('unlocks online features for a verified user', async () => {
    const user = userEvent.setup();
    const props = renderHome({ user: { displayName: 'Alice', emailVerified: true } });

    expect(screen.queryByText('Подтвердите email, чтобы открыть сетевую игру и профиль.')).toBeNull();

    const onlineButton = screen.getByRole('button', { name: /Играть по сети/ }) as HTMLButtonElement;
    expect(onlineButton.disabled).toBe(false);
    await user.click(onlineButton);

    expect(props.onOnlineGame).toHaveBeenCalledTimes(1);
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
    renderHome({ restoreError: 'Не удалось восстановить сессию', onRetryRestore });

    expect(screen.getByRole('alert').textContent).toContain('Не удалось восстановить сессию');

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(onRetryRestore).toHaveBeenCalledTimes(1);
  });
});
