import type { ComponentProps } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { MobileMenu } from './MobileMenu';

function renderMenu(overrides: Partial<ComponentProps<typeof MobileMenu>> = {}) {
  const props: ComponentProps<typeof MobileMenu> = {
    isOpen: true,
    onClose: vi.fn(),
    homePath: '/',
    profilePath: '/profile',
    loginPath: '/login',
    isAuthPage: false,
    user: { displayName: 'Alice', email: 'alice@example.com' },
    theme: 'dark',
    onThemeChange: vi.fn(),
    onLogout: vi.fn(),
    onNavigate: vi.fn(),
    ...overrides,
  };

  render(
    <MemoryRouter>
      <I18nTestProvider>
        <MobileMenu {...props} />
      </I18nTestProvider>
    </MemoryRouter>,
  );

  return props;
}

describe('MobileMenu', () => {
  it('renders nothing when closed', () => {
    renderMenu({ isOpen: false });

    expect(screen.queryByRole('dialog', { name: 'Меню' })).toBeNull();
  });

  it('renders menu sections and user info when open', () => {
    renderMenu();

    expect(screen.getByRole('dialog', { name: 'Меню' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Играть' })).toBeTruthy();
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('alice@example.com')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Открыть профиль' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Выйти' })).toBeTruthy();
  });

  it('renders without email when email is missing', () => {
    renderMenu({ user: { displayName: 'Alice' } });

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.queryByText('alice@example.com')).toBeNull();
  });

  it('closes on overlay click, close button and Escape', async () => {
    const user = userEvent.setup();
    const props = renderMenu();

    await user.click(screen.getByRole('button', { name: 'Закрыть меню' }));
    expect(props.onClose).toHaveBeenCalledTimes(1);

    const overlay = document.querySelector('.mobile-menu__overlay') as HTMLElement;
    await user.click(overlay);
    expect(props.onClose).toHaveBeenCalledTimes(2);

    await user.keyboard('{Escape}');
    expect(props.onClose).toHaveBeenCalledTimes(3);
  });

  it('toggles sections', async () => {
    const user = userEvent.setup();
    renderMenu();

    const playHeader = screen.getByRole('button', { name: 'Игра' });
    const settingsHeader = screen.getByRole('button', { name: 'Настройки' });
    const profileHeader = screen.getByRole('button', { name: 'Профиль' });
    const themeHeader = screen.getByRole('button', { name: 'Тема' });

    for (const header of [playHeader, settingsHeader, profileHeader, themeHeader]) {
      const section = header.closest('.mm-section');
      expect(section?.className).toContain('mm-section--open');
      await user.click(header);
      expect(section?.className).not.toContain('mm-section--open');
      await user.click(header);
      expect(section?.className).toContain('mm-section--open');
    }
  });

  it('changes theme and handles profile/logout actions', async () => {
    const user = userEvent.setup();
    const props = renderMenu();

    await user.click(screen.getByRole('button', { name: 'Светлая' }));
    expect(props.onThemeChange).toHaveBeenCalledWith('light');

    await user.click(screen.getByRole('button', { name: 'Тёмная' }));
    expect(props.onThemeChange).toHaveBeenCalledWith('dark');

    await user.click(screen.getByRole('button', { name: 'Открыть профиль' }));
    expect(props.onNavigate).toHaveBeenCalledWith('/profile');
    expect(props.onClose).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Выйти' }));
    expect(props.onLogout).toHaveBeenCalledTimes(1);
  });

  it('shows login action for guest when not on auth page', async () => {
    const user = userEvent.setup();
    const props = renderMenu({ user: null, isAuthPage: false });

    expect(screen.queryByText('Профиль')).toBeNull();
    const loginButton = screen.getByRole('button', { name: /Войти/i });
    await user.click(loginButton);

    expect(props.onNavigate).toHaveBeenCalledWith('/login');
    expect(props.onClose).toHaveBeenCalled();
  });

  it('hides login action for guest on auth page', () => {
    renderMenu({ user: null, isAuthPage: true });

    expect(screen.queryByRole('button', { name: /Войти/i })).toBeNull();
  });
});
