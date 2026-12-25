import type { MessageKey } from '@/shared/i18n';

import { ApiError } from '@/shared/api';
import { createDeferred, LocaleSwitchButton, renderWithAuth } from '@/test/authTestUtils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { HomeUser } from './HomeScreen';

import { HomeScreen } from './HomeScreen';

const defaultProps = {
  user: null as HomeUser | null,
  restoreError: null as MessageKey | null,
  onModeSelect: vi.fn(),
  onResendVerification: vi.fn(async () => {}),
  onRetryRestore: vi.fn(async () => {}),
};

function renderHome(overrides: Partial<typeof defaultProps> = {}) {
  const props = { ...defaultProps, ...overrides };
  renderWithAuth(<HomeScreen {...props} />);

  return props;
}

describe('HomeScreen', () => {
  it('shows mode cards and locks online for a guest', () => {
    renderHome();

    expect(screen.getByRole('heading', { name: 'Играть' })).toBeTruthy();

    expect(screen.getByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /На одном устройстве/ })).toBeTruthy();
    expect(screen.getByText(/Доступно после входа в аккаунт/)).toBeTruthy();

    const onlineButton = screen.getByRole('button', { name: /Онлайн-игра/ }) as HTMLButtonElement;
    expect(onlineButton.disabled).toBe(true);
  });

  it('selects vs computer mode from the main menu', async () => {
    const user = userEvent.setup();
    const props = renderHome();

    await user.click(screen.getByRole('button', { name: /Против компьютера/ }));

    expect(props.onModeSelect).toHaveBeenCalledTimes(1);
  });

  it('asks an unverified user to confirm the email', () => {
    renderHome({ user: { displayName: 'Alice', emailVerified: false } });

    expect(screen.getAllByText(/Подтвердите email/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Подтвердите email, чтобы открыть сетевую игру и профиль.')).toBeTruthy();

    const onlineButton = screen.getByRole('button', { name: /Онлайн-игра/ }) as HTMLButtonElement;
    expect(onlineButton.disabled).toBe(true);
  });

  it('unlocks online features for a verified user', async () => {
    const user = userEvent.setup();
    const props = renderHome({ user: { displayName: 'Alice', emailVerified: true } });

    expect(screen.queryByText('Подтвердите email, чтобы открыть сетевую игру и профиль.')).toBeNull();

    const onlineButton = screen.getByRole('button', { name: /Онлайн-игра/ }) as HTMLButtonElement;
    expect(onlineButton.disabled).toBe(false);
    await user.click(onlineButton);

    expect(props.onModeSelect).toHaveBeenCalledTimes(1);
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

  it('re-renders the resend result in the new locale after switching language', async () => {
    const user = userEvent.setup();
    renderWithAuth(
      <>
        <LocaleSwitchButton locale="en" />
        <HomeScreen {...defaultProps} user={{ displayName: 'Alice', emailVerified: false }} />
      </>,
    );

    await user.click(screen.getByRole('button', { name: 'Отправить письмо ещё раз' }));
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('Письмо отправлено. Проверьте почту.');
    });

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('Email sent. Check your inbox.');
    });
  });
});
