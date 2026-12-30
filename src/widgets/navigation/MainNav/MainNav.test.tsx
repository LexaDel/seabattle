import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { MainNav } from './MainNav';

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
  it('renders navigation items', () => {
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

  it('marks rating link active on rating route', () => {
    render(
      <MemoryRouter initialEntries={['/rating']}>
        <MainNav />
      </MemoryRouter>,
    );

    const ratingLink = screen.getByRole('link', { name: /Рейтинг/ });
    expect(ratingLink.getAttribute('aria-current')).toBe('page');
    expect(ratingLink.className).toContain('nav-item--active');
  });
});
