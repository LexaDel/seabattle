import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Header } from './Header';

const navigate = vi.fn();
const logout = vi.fn().mockResolvedValue(undefined);
const setTheme = vi.fn();

const authState = vi.hoisted(() => ({
  user: null as null | { id: string; email: string; displayName: string },
  restoreError: null as Error | null,
}));

const serverHealthState = vi.hoisted(() => ({
  isServerUnavailable: false,
  isChecking: false,
}));

vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();

  return {
    ...actual,
    useNavigate: () => navigate,
  };
});

vi.mock('@/shared/i18n', () => ({
  useTranslation: () => (key: string) => {
    const messages: Record<string, string> = {
      'app.brand': 'SeaBattle',
      'app.brandAria': 'На главную',
      'menu.open': 'Открыть меню',
      'menu.close': 'Закрыть меню',
      'menu.profile.open': 'Открыть профиль',
      'userMenu.login': 'Войти',
      'server.unavailable': 'Сервер недоступен',
    };

    return messages[key] ?? key;
  },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: authState.user,
    restoreError: authState.restoreError,
    logout,
  }),
}));

vi.mock('../../../lib', () => ({
  useServerHealth: () => serverHealthState,
  useTheme: () => ({ theme: 'dark', setTheme }),
}));

vi.mock('@/features/i18n', () => ({
  DesktopLanguageSwitcher: () => <div data-testid="desktop-language-switcher" />,
}));

vi.mock('@/widgets/navigation', () => ({
  MainNav: ({ variant = 'desktop' }: { variant?: string }) => <nav data-testid={`main-nav-${variant}`} />,
}));

vi.mock('@/widgets/mobile-menu', () => ({
  MobileMenu: ({ isOpen }: { isOpen: boolean }) => <div data-testid="mobile-menu" data-open={String(isOpen)} />,
}));

describe('Header', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.restoreError = null;
    serverHealthState.isServerUnavailable = false;
  });

  it('renders brand, desktop nav and login button for guest', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'На главную' })).toBeTruthy();
    expect(screen.getByTestId('main-nav-desktop')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Войти' })).toBeTruthy();
  });

  it('navigates to profile when avatar is clicked', async () => {
    const user = userEvent.setup();
    authState.user = { id: 'u1', email: 'a@b.c', displayName: 'Player One' };

    render(
      <MemoryRouter initialEntries={['/']}>
        <Header />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Player One' }));

    expect(navigate).toHaveBeenCalledWith('/profile');
  });

  it('opens mobile menu by burger button', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/']}>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('mobile-menu').getAttribute('data-open')).toBe('false');

    await user.click(screen.getByRole('button', { name: 'Открыть меню' }));

    expect(screen.getByTestId('mobile-menu').getAttribute('data-open')).toBe('true');
  });

  it('shows server status indicator when server is unavailable', () => {
    serverHealthState.isServerUnavailable = true;

    render(
      <MemoryRouter initialEntries={['/']}>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole('img', { name: 'Сервер недоступен' }).length).toBeGreaterThan(0);
  });
});
