import { ApiError } from '@/shared/api';
import { createDeferred, seedAuthTokens, TEST_TOKENS, TEST_USER } from '@/test/authTestUtils';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from './App';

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

vi.mock('../../../features/auth/api/authApi', () => api);

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return {
    ...actual,
    getHealth: vi.fn().mockResolvedValue({ status: 'ok' }),
  };
});

const onlineLobby = vi.hoisted(() => ({
  connectionStatus: 'online',
  room: null,
  gameView: null,
  restoreCode: null,
  error: null,
  pendingAction: null,
  currentUserId: 'user-1',
  createRoom: vi.fn(),
  joinRoom: vi.fn(),
  setReady: vi.fn(),
  startRoom: vi.fn(),
  leaveRoom: vi.fn(),
  surrenderRoom: vi.fn(),
  takeShot: vi.fn(),
  reconnectRoom: vi.fn(),
  dismissRestore: vi.fn(),
  retryConnection: vi.fn(),
}));

vi.mock('../../../features/online-lobby/model/useOnlineLobby', () => ({ useOnlineLobby: () => onlineLobby }));

const profileQuery = vi.hoisted(() => ({
  data: { wins: 7, losses: 3 },
  error: null,
  isLoading: false,
  refetch: vi.fn(),
}));

vi.mock('../../../features/profile/api/useProfileQuery', () => ({ useProfileQuery: () => profileQuery }));

describe('App', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    window.localStorage.setItem('seabattle.locale', 'ru');
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('shows the main menu first', async () => {
    render(<App />);

    expect(await screen.findByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /На одном устройстве/ })).toBeTruthy();
  });

  it('opens the local game setup and returns to the main menu', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /Против компьютера/ }));
    expect(await screen.findByText('Выберите уровень сложности')).toBeTruthy();

    await user.click(screen.getByRole('link', { name: 'Морской бой - на главную' }));
    expect(await screen.findByRole('button', { name: /Против компьютера/ })).toBeTruthy();
  });

  it('opens the online lobby for a verified user', async () => {
    const user = userEvent.setup();
    api.login.mockResolvedValue({ user: TEST_USER, tokens: TEST_TOKENS });
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    await user.type(await screen.findByLabelText('Email'), TEST_USER.email);
    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText(TEST_USER.displayName)).toBeTruthy();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });

    await user.click(await screen.findByRole('button', { name: /Онлайн/ }));

    expect(await screen.findByRole('heading', { name: 'Сетевая игра' })).toBeTruthy();
    expect(window.location.pathname).toBe('/online');
    expect(screen.getByRole('button', { name: 'Создать комнату' })).toBeTruthy();
  });

  it('redirects a guest from the online lobby to login', async () => {
    window.history.replaceState({}, '', '/online');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');
  });

  it('redirects an unverified user from the online lobby to home', async () => {
    seedAuthTokens();
    api.getMe.mockResolvedValue({ ...TEST_USER, emailVerified: false });
    window.history.replaceState({}, '', '/online');
    render(<App />);

    expect(await screen.findByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('opens the profile for a verified user', async () => {
    const user = userEvent.setup();
    api.login.mockResolvedValue({ user: TEST_USER, tokens: TEST_TOKENS });
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    await user.type(await screen.findByLabelText('Email'), TEST_USER.email);
    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText(TEST_USER.displayName)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: TEST_USER.displayName }));
    await user.click(screen.getByRole('menuitem', { name: 'Профиль' }));

    expect(await screen.findByRole('heading', { name: 'Профиль' })).toBeTruthy();
    expect(window.location.pathname).toBe('/profile');
    expect(screen.getByText('70%')).toBeTruthy();
  });

  it('opens the auth screen and returns to the main menu', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(await screen.findByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('opens the signin page and password recovery modal', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(await screen.findByRole('heading', { name: 'Регистрация' })).toBeTruthy();
    expect(window.location.pathname).toBe('/signin');

    await user.click(screen.getByRole('button', { name: 'Уже есть аккаунт? Войти' }));
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');

    await user.click(screen.getByRole('button', { name: 'Забыли пароль?' }));
    expect(await screen.findByRole('dialog', { name: 'Восстановление пароля' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');

    await user.click(screen.getByRole('button', { name: 'Ко входу' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.pathname).toBe('/login');
  });

  it('returns home from the signin page', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
    expect(await screen.findByRole('heading', { name: 'Регистрация' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(await screen.findByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('redirects an unknown route to the main menu', async () => {
    window.history.replaceState({}, '', '/unknown/path');
    render(<App />);

    expect(await screen.findByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('redirects legacy auth routes', async () => {
    window.history.replaceState({}, '', '/auth/register');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Регистрация' })).toBeTruthy();
    expect(window.location.pathname).toBe('/signin');
  });

  it('opens the legacy password recovery URL as a modal', async () => {
    window.history.replaceState({}, '', '/auth/forgot-password');
    render(<App />);

    expect(await screen.findByRole('dialog', { name: 'Восстановление пароля' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');
  });

  it('reuses the router when the app rerenders', async () => {
    window.history.replaceState({}, '', '/login');
    const { rerender } = render(<App />);

    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeTruthy();

    rerender(<App />);

    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');
  });

  it('logs in from the auth screen and logs out from the main menu', async () => {
    const user = userEvent.setup();
    api.login.mockResolvedValue({ user: TEST_USER, tokens: TEST_TOKENS });
    api.logout.mockResolvedValue({ message: 'ok' });
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    await user.type(screen.getByLabelText('Email'), TEST_USER.email);
    await user.type(screen.getByLabelText('Пароль'), 'Password1!');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText(TEST_USER.displayName)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: TEST_USER.displayName }));
    await user.click(screen.getByRole('menuitem', { name: 'Выйти' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Войти' })).toBeTruthy();
    });
    expect(api.logout).toHaveBeenCalledWith(TEST_TOKENS.accessToken, TEST_TOKENS.refreshToken);
  });

  it('shows a loading state while restoring the session', async () => {
    const user = userEvent.setup();
    const deferred = createDeferred<typeof TEST_USER>();
    seedAuthTokens();
    api.getMe.mockReturnValue(deferred.promise);
    render(<App />);

    expect(screen.getByRole('status').textContent).toBe('Восстанавливаем сессию…');

    deferred.resolve(TEST_USER);

    expect(await screen.findByText(TEST_USER.displayName)).toBeTruthy();

    api.logout.mockResolvedValue({ message: 'ok' });
    await user.click(screen.getByRole('button', { name: TEST_USER.displayName }));
    await user.click(screen.getByRole('menuitem', { name: 'Выйти' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Войти' })).toBeTruthy();
    });
  });

  it('shows server unavailable indicator and disables login when session restore fails', async () => {
    seedAuthTokens();
    api.getMe.mockRejectedValueOnce(new ApiError('Network down', 0));
    render(<App />);

    expect((await screen.findAllByRole('img', { name: 'Сервер недоступен' })).length).toBeGreaterThan(0);
    expect((screen.getByRole('button', { name: 'Войти' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('handles an email verification deep link and cleans the URL', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/verify-email?token=verify-token');
    api.verifyEmail.mockResolvedValue({ message: 'ok' });
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Email подтверждён' })).toBeTruthy();
    });
    expect(api.verifyEmail).toHaveBeenCalledTimes(1);
    expect(api.verifyEmail).toHaveBeenCalledWith('verify-token');
    expect(window.location.pathname).toBe('/login');
    expect(window.location.search).toBe('');

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(await screen.findByRole('button', { name: /Против компьютера/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('handles a password reset deep link and preserves a base path', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/seabattle/reset-password/?token=reset-token');
    api.resetPassword.mockResolvedValue({ message: 'ok' });
    render(<App />);

    const dialog = await screen.findByRole('dialog', { name: 'Новый пароль' });
    expect(window.location.pathname).toBe('/seabattle/login');

    await user.type(within(dialog).getByLabelText('Новый пароль'), 'NewPassword1!');
    await user.type(within(dialog).getByLabelText('Повторите пароль'), 'NewPassword1!');
    await user.click(screen.getByRole('button', { name: 'Сохранить пароль' }));

    expect(await screen.findByRole('heading', { name: 'Пароль обновлён' })).toBeTruthy();
    expect(api.resetPassword).toHaveBeenCalledWith('reset-token', 'NewPassword1!');
  });
});
