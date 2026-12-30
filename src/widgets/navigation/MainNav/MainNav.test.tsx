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
  });
});
