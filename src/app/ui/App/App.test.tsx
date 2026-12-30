import type { FC } from 'react';

import { ApiError, getHealth } from '@/shared/api';
import { createDeferred, seedAuthTokens, TEST_TOKENS, TEST_USER, TEST_USER_UNVERIFIED } from '@/test/authTestUtils';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LOCAL_GAME_MODE } from '../../../pages/local-game/model/setupTypes';
import { APP_PATHS } from '../../router/config/paths';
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
    getHealth: vi.fn(),
  };
});

vi.mock('@/features/online-lobby', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/online-lobby')>();
  return {
    ...actual,
    OnlineLobbyRealtimeBridge: () => null,
  };
});

vi.mock('@/features/friends', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/friends')>();
  return {
    ...actual,
    FriendsRealtimeBridge: () => null,
    InvitesRealtimeBridge: () => null,
    IncomingBattleInviteModal: () => null,
  };
});

interface HomePageStubProps {
  user: { displayName: string } | null;
  onModeSelect: (mode: string) => void;
}

interface AuthPageStubProps {
  initialMode?: string;
  token?: string;
  onBack: () => void;
  onRegister: () => void;
}

interface BackPageStubProps {
  onBack: () => void;
}

interface RegisterPageStubProps {
  onBack: () => void;
  onLogin: () => void;
}

interface ProfilePageStubProps {
  onBack: () => void;
  onOpenOnlineLobby?: () => void;
}

vi.mock('@/pages/home', () => ({
  default: (({ user, onModeSelect }: HomePageStubProps) => {
    const handleLocalMode = () => onModeSelect(LOCAL_GAME_MODE.VS_COMPUTER);
    const handleOnlineMode = () => onModeSelect(LOCAL_GAME_MODE.ONLINE);

    return (
      <div data-testid="home-page" data-user-name={user?.displayName ?? ''}>
        <button type="button" onClick={handleLocalMode}>
          stub-mode-local
        </button>
        <button type="button" onClick={handleOnlineMode}>
          stub-mode-online
        </button>
      </div>
    );
  }) satisfies FC<HomePageStubProps>,
}));

vi.mock('@/pages/local-game', () => ({
  default: (({ onBack }: BackPageStubProps) => (
    <div data-testid="local-game-page">
      <button type="button" onClick={onBack}>
        stub-local-back
      </button>
    </div>
  )) satisfies FC<BackPageStubProps>,
}));

vi.mock('@/pages/auth', () => ({
  default: (({ initialMode, token, onBack, onRegister }: AuthPageStubProps) => (
    <div data-testid="auth-page" data-mode={initialMode ?? 'login'} data-token={token ?? ''}>
      <button type="button" onClick={onBack}>
        stub-auth-back
      </button>
      <button type="button" onClick={onRegister}>
        stub-auth-register
      </button>
    </div>
  )) satisfies FC<AuthPageStubProps>,
}));

vi.mock('@/pages/register', () => ({
  default: (({ onBack, onLogin }: RegisterPageStubProps) => (
    <div data-testid="register-page">
      <button type="button" onClick={onBack}>
        stub-register-back
      </button>
      <button type="button" onClick={onLogin}>
        stub-register-login
      </button>
    </div>
  )) satisfies FC<RegisterPageStubProps>,
}));

vi.mock('@/pages/online-lobby', () => ({
  default: (({ onBack }: BackPageStubProps) => (
    <div data-testid="online-lobby-page">
      <button type="button" onClick={onBack}>
        stub-online-back
      </button>
    </div>
  )) satisfies FC<BackPageStubProps>,
}));

vi.mock('@/pages/profile', () => ({
  default: (({ onBack, onOpenOnlineLobby }: ProfilePageStubProps) => (
    <div data-testid="profile-page">
      <button type="button" onClick={onBack}>
        stub-profile-back
      </button>
      <button type="button" onClick={onOpenOnlineLobby}>
        stub-profile-online
      </button>
    </div>
  )) satisfies FC<ProfilePageStubProps>,
}));

vi.mock('@/pages/history', () => ({
  default: (() => <div data-testid="history-page" />) satisfies FC,
}));

interface RatingPageStubProps {
  onPlayOnline: () => void;
}

vi.mock('@/pages/rating', () => ({
  default: (({ onPlayOnline }: RatingPageStubProps) => (
    <div data-testid="rating-page">
      <button type="button" onClick={onPlayOnline}>
        stub-rating-online
      </button>
    </div>
  )) satisfies FC<RatingPageStubProps>,
}));

describe('App', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getHealth).mockResolvedValue({ status: 'ok' });
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.localStorage.setItem('seabattle.locale', 'ru');
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('shows the home page first for a guest', async () => {
    render(<App />);

    expect((await screen.findByTestId('home-page')).getAttribute('data-user-name')).toBe('');
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('opens local game from home and returns home via onBack callback', async () => {
    const user = userEvent.setup({ delay: null });
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'stub-mode-local' }));
    expect(await screen.findByTestId('local-game-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.localGame);

    await user.click(screen.getByRole('button', { name: 'stub-local-back' }));
    expect(await screen.findByTestId('home-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('opens the auth page from header and navigates to register, back and home', async () => {
    const user = userEvent.setup({ delay: null });
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Войти' }));
    const authPage = await screen.findByTestId('auth-page');
    expect(authPage.getAttribute('data-mode')).toBe('login');
    expect(window.location.pathname).toBe(APP_PATHS.login);

    await user.click(screen.getByRole('button', { name: 'stub-auth-register' }));
    expect(await screen.findByTestId('register-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.signin);

    await user.click(screen.getByRole('button', { name: 'stub-register-login' }));
    expect(await screen.findByTestId('auth-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.login);

    await user.click(screen.getByRole('button', { name: 'stub-auth-register' }));
    await screen.findByTestId('register-page');
    await user.click(screen.getByRole('button', { name: 'stub-register-back' }));
    expect(await screen.findByTestId('home-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('returns home from auth page via onBack callback', async () => {
    const user = userEvent.setup({ delay: null });
    window.history.replaceState({}, '', APP_PATHS.login);
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'stub-auth-back' }));
    expect(await screen.findByTestId('home-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('redirects a guest from protected routes to login', async () => {
    window.history.replaceState({}, '', APP_PATHS.onlineLobby);
    render(<App />);

    expect((await screen.findByTestId('auth-page')).getAttribute('data-mode')).toBe('login');
    expect(window.location.pathname).toBe(APP_PATHS.login);
  });

  it('redirects a guest from the history route to login', async () => {
    window.history.replaceState({}, '', APP_PATHS.history);
    render(<App />);

    expect((await screen.findByTestId('auth-page')).getAttribute('data-mode')).toBe('login');
    expect(window.location.pathname).toBe(APP_PATHS.login);
  });

  it('opens the history route for a verified user', async () => {
    seedAuthTokens();
    api.getMe.mockResolvedValue(TEST_USER);
    window.history.replaceState({}, '', APP_PATHS.history);
    render(<App />);

    expect(await screen.findByTestId('history-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.history);
  });

  it('redirects a guest from the rating route to login', async () => {
    window.history.replaceState({}, '', APP_PATHS.rating);
    render(<App />);

    expect((await screen.findByTestId('auth-page')).getAttribute('data-mode')).toBe('login');
    expect(window.location.pathname).toBe(APP_PATHS.login);
  });

  it('opens the rating route for a verified user and navigates to online lobby from CTA', async () => {
    const user = userEvent.setup({ delay: null });
    seedAuthTokens();
    api.getMe.mockResolvedValue(TEST_USER);
    window.history.replaceState({}, '', APP_PATHS.rating);
    render(<App />);

    expect(await screen.findByTestId('rating-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.rating);

    await user.click(screen.getByRole('button', { name: 'stub-rating-online' }));
    expect(await screen.findByTestId('online-lobby-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.onlineLobby);
  });

  it('redirects an unverified user from rating to home', async () => {
    seedAuthTokens();
    api.getMe.mockResolvedValue(TEST_USER_UNVERIFIED);
    window.history.replaceState({}, '', APP_PATHS.rating);
    render(<App />);

    expect(await screen.findByTestId('home-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('redirects a guest from online mode on home to login', async () => {
    const user = userEvent.setup({ delay: null });
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'stub-mode-online' }));
    expect((await screen.findByTestId('auth-page')).getAttribute('data-mode')).toBe('login');
    expect(window.location.pathname).toBe(APP_PATHS.login);
  });

  it('redirects an unverified user from the online lobby to home', async () => {
    seedAuthTokens();
    api.getMe.mockResolvedValue(TEST_USER_UNVERIFIED);
    window.history.replaceState({}, '', APP_PATHS.onlineLobby);
    render(<App />);

    expect((await screen.findByTestId('home-page')).getAttribute('data-user-name')).toBe(
      TEST_USER_UNVERIFIED.displayName,
    );
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('redirects an unverified user from history to home', async () => {
    seedAuthTokens();
    api.getMe.mockResolvedValue(TEST_USER_UNVERIFIED);
    window.history.replaceState({}, '', APP_PATHS.history);
    render(<App />);

    expect(await screen.findByTestId('home-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('opens online lobby and profile for a verified user and navigates between them', async () => {
    const user = userEvent.setup({ delay: null });
    seedAuthTokens();
    api.getMe.mockResolvedValue(TEST_USER);
    window.history.replaceState({}, '', APP_PATHS.onlineLobby);
    render(<App />);

    expect(await screen.findByTestId('online-lobby-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.onlineLobby);

    await user.click(screen.getByRole('button', { name: 'stub-online-back' }));
    expect(await screen.findByTestId('home-page')).toBeTruthy();

    await user.click(await screen.findByRole('button', { name: TEST_USER.displayName }));
    expect(await screen.findByTestId('profile-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.profile);

    await user.click(screen.getByRole('button', { name: 'stub-profile-online' }));
    expect(await screen.findByTestId('online-lobby-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.onlineLobby);
  });

  it('does not expose a standalone /stats route and redirects it to home', async () => {
    expect('stats' in APP_PATHS).toBe(false);

    window.history.replaceState({}, '', '/stats');
    render(<App />);

    expect(await screen.findByTestId('home-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.home);
  });

  it('redirects unknown and legacy routes to the expected screens', async () => {
    window.history.replaceState({}, '', '/unknown/path');
    const { unmount } = render(<App />);
    expect(await screen.findByTestId('home-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.home);
    unmount();

    window.history.replaceState({}, '', APP_PATHS.legacyAuth);
    const legacyLogin = render(<App />);
    expect(await screen.findByTestId('auth-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.login);
    legacyLogin.unmount();

    window.history.replaceState({}, '', APP_PATHS.legacyRegister);
    render(<App />);
    expect(await screen.findByTestId('register-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.signin);
  });

  it('opens the legacy password recovery URL as the forgot-password auth mode', async () => {
    window.history.replaceState({}, '', APP_PATHS.legacyForgotPassword);
    render(<App />);

    const authPage = await screen.findByTestId('auth-page');
    expect(authPage.getAttribute('data-mode')).toBe('forgot-password');
    expect(window.location.pathname).toBe(APP_PATHS.login);
  });

  it('passes email verification deep link token to auth page and cleans the URL', async () => {
    window.history.replaceState({}, '', `${APP_PATHS.verifyEmail}?token=verify-token`);
    render(<App />);

    const authPage = await screen.findByTestId('auth-page');
    expect(authPage.getAttribute('data-mode')).toBe('verify-email');
    expect(authPage.getAttribute('data-token')).toBe('verify-token');

    await waitFor(() => {
      expect(window.location.pathname).toBe(APP_PATHS.login);
      expect(window.location.search).toBe('');
    });
    expect(api.verifyEmail).not.toHaveBeenCalled();
  });

  it('passes password reset deep link token to auth page and preserves a base path', async () => {
    window.history.replaceState({}, '', '/seabattle/reset-password/?token=reset-token');
    render(<App />);

    const authPage = await screen.findByTestId('auth-page');
    expect(authPage.getAttribute('data-mode')).toBe('reset-password');
    expect(authPage.getAttribute('data-token')).toBe('reset-token');

    await waitFor(() => {
      expect(window.location.pathname).toBe('/seabattle/login');
    });
    expect(window.location.search).toBe('');
  });

  it('reuses the router when the app rerenders', async () => {
    window.history.replaceState({}, '', APP_PATHS.login);
    const { rerender } = render(<App />);

    expect(await screen.findByTestId('auth-page')).toBeTruthy();

    rerender(<App />);

    expect(screen.getByTestId('auth-page')).toBeTruthy();
    expect(window.location.pathname).toBe(APP_PATHS.login);
  });

  it('logs out from the main menu for an authenticated session', async () => {
    const user = userEvent.setup({ delay: null });
    seedAuthTokens();
    api.getMe.mockResolvedValue(TEST_USER);
    api.logout.mockResolvedValue({ message: 'ok' });
    render(<App />);

    expect((await screen.findByTestId('home-page')).getAttribute('data-user-name')).toBe(TEST_USER.displayName);

    await user.click(document.querySelector('.layout-header__menu-toggle') as HTMLElement);
    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    await waitFor(() => {
      expect(screen.getByTestId('home-page').getAttribute('data-user-name')).toBe('');
    });
    expect(api.logout).toHaveBeenCalledWith(TEST_TOKENS.accessToken, TEST_TOKENS.refreshToken);
    expect(await screen.findByRole('button', { name: 'Войти' })).toBeTruthy();
  });

  it('shows a loading state while restoring the session', async () => {
    const deferred = createDeferred<typeof TEST_USER>();
    seedAuthTokens();
    api.getMe.mockReturnValue(deferred.promise);
    render(<App />);

    expect(screen.getByRole('status').textContent).toBe('Восстанавливаем сессию…');

    await act(async () => {
      deferred.resolve(TEST_USER);
    });

    expect((await screen.findByTestId('home-page')).getAttribute('data-user-name')).toBe(TEST_USER.displayName);
  });

  it('shows server unavailable indicator and disables login when session restore fails', async () => {
    seedAuthTokens();
    api.getMe.mockRejectedValueOnce(new ApiError('Network down', 0));
    render(<App />);

    expect((await screen.findAllByRole('img', { name: 'Сервер недоступен' })).length).toBeGreaterThan(0);
    expect((screen.getByRole('button', { name: 'Войти' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
