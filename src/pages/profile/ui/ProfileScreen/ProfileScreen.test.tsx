import type { ReactNode } from 'react';

import { I18nTestProvider, TEST_USER } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfileScreen } from './ProfileScreen';

const profileQuery = vi.hoisted(() => ({
  data: { wins: 7, losses: 3 } as { wins: number; losses: number } | undefined,
  error: null as Error | null,
  isLoading: false,
  refetch: vi.fn(),
}));

const logout = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('../../../../features/profile/api/useProfileQuery', () => ({ useProfileQuery: () => profileQuery }));
vi.mock('../../../../features/auth/model/useAuth', () => ({ useAuth: () => ({ user: TEST_USER, logout }) }));

const renderScreen = (ui: ReactNode) => render(<I18nTestProvider>{ui}</I18nTestProvider>);

describe('ProfileScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Object.assign(profileQuery, {
      data: { wins: 7, losses: 3 },
      error: null,
      isLoading: false,
    });
  });

  it('shows the display name and statistics', () => {
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('70%')).toBeTruthy();
  });

  it('shows no win rate without games', () => {
    profileQuery.data = { wins: 0, losses: 0 };
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    expect(screen.getByText('Сыгранных матчей пока нет.')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('retries a failed statistics request', async () => {
    const user = userEvent.setup();
    profileQuery.data = undefined;
    profileQuery.error = new Error('Network down');
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    expect(screen.getByRole('alert').textContent).toContain('Произошла ошибка. Попробуйте ещё раз.');

    await user.click(screen.getByRole('button', { name: 'Повторить' }));

    expect(profileQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('logs out from the profile page', async () => {
    const user = userEvent.setup();
    renderScreen(<ProfileScreen onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Выйти' }));

    expect(logout).toHaveBeenCalledTimes(1);
  });
});
