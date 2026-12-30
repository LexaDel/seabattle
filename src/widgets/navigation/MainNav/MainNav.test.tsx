import type { AuthUser } from '@/features/auth';

import { AUTH_USER_FIXTURE } from '@/test/fixtures';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MainNav } from './MainNav';

const authState = vi.hoisted(() => ({
  user: null as AuthUser | null,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: authState.user }),
}));

vi.mock('@/shared/i18n', () => ({
  useTranslation: () => (key: string) => {
    if (key === 'nav.play') {
      return 'Играть';
    }

    if (key === 'nav.history') {
      return 'История';
    }

    if (key === 'nav.rating') {
      return 'Рейтинг';
    }

    return key;
  },
}));

describe('MainNav', () => {
  beforeEach(() => {
    authState.user = AUTH_USER_FIXTURE;
  });

  it('renders navigation items for authenticated user', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <MainNav />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation')).not.toBeNull();
    expect(screen.getByRole('link', { name: /Играть/ })).not.toBeNull();
    const historyLink = screen.getByRole('link', { name: /История/ });
    expect(historyLink.getAttribute('href')).toBe('/history');
    const ratingLink = screen.getByRole('link', { name: /Рейтинг/ });
    expect(ratingLink.getAttribute('href')).toBe('/rating');
    expect(ratingLink.getAttribute('aria-current')).not.toBe('page');
  });

  it('marks rating link active on rating route for authenticated user', () => {
    render(
      <MemoryRouter initialEntries={['/rating']}>
        <MainNav />
      </MemoryRouter>,
    );

    const ratingLink = screen.getByRole('link', { name: /Рейтинг/ });
    expect(ratingLink.getAttribute('aria-current')).toBe('page');
    expect(ratingLink.className).toContain('nav-item--active');
  });

  it.each(['desktop', 'mobile'] as const)('hides history and rating links from guest in %s variant', (variant) => {
    authState.user = null;

    render(
      <MemoryRouter initialEntries={['/']}>
        <MainNav variant={variant} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Играть/ })).not.toBeNull();
    expect(screen.queryByRole('link', { name: /История/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Рейтинг/ })).toBeNull();
  });
});
