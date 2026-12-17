import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { HomeUser } from './HomeScreen';

import { HomeScreen } from './HomeScreen';

const defaultProps = {
  user: null as HomeUser | null,
  onLocalGame: vi.fn(),
  onAuth: vi.fn(),
  onOnlineGame: vi.fn(),
  onProfile: vi.fn(),
};

function renderHome(overrides: Partial<typeof defaultProps> = {}) {
  const props = { ...defaultProps, ...overrides };
  render(<HomeScreen {...props} />);

  return props;
}

describe('HomeScreen', () => {
  it('offers a local game to a guest and locks online features', () => {
    const props = renderHome();

    expect(screen.getByRole('heading', { name: 'Морской бой' })).toBeTruthy();
    expect(screen.getByText('Гость')).toBeTruthy();
    expect(screen.getAllByText('Войдите в аккаунт')).toHaveLength(2);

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

  it('asks an unverified user to confirm the email', () => {
    renderHome({ user: { displayName: 'Alice', emailVerified: false } });

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getAllByText('Подтвердите email')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Войти / Зарегистрироваться' })).toBeNull();

    const onlineButton = screen.getByRole('button', { name: /Играть по сети/ }) as HTMLButtonElement;
    const profileButton = screen.getByRole('button', { name: /Профиль/ }) as HTMLButtonElement;

    expect(onlineButton.disabled).toBe(true);
    expect(profileButton.disabled).toBe(true);
  });

  it('unlocks online features for a verified user', async () => {
    const user = userEvent.setup();
    const props = renderHome({ user: { displayName: 'Alice', emailVerified: true } });

    expect(screen.queryByText('Подтвердите email')).toBeNull();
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
});
