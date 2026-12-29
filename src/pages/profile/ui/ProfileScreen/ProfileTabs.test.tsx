import type { ComponentProps, FC } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ProfileTabs } from './ProfileTabs';

vi.mock('@/features/friends', () => ({
  PresenceVisibilityPanel: (({ userId }: { userId: string }) => (
    <div data-testid="presence-panel">{userId}</div>
  )) satisfies FC<{ userId: string }>,
  AddFriendModal: (() => null) satisfies FC,
  FriendRequestsPanel: (() => null) satisfies FC,
  FriendsList: (() => null) satisfies FC,
}));

const noop = vi.fn();

const renderTabs = (props: Partial<ComponentProps<typeof ProfileTabs>> = {}) =>
  render(
    <I18nTestProvider>
      <ProfileTabs
        stats={{ wins: 7, losses: 3 }}
        isLoading={false}
        error={null}
        onRetry={noop}
        incomingCount={0}
        userId="user-1"
        {...props}
      />
    </I18nTestProvider>,
  );

describe('ProfileTabs', () => {
  it('renders stats tab by default and friends tab without count when no incoming requests', () => {
    renderTabs();

    expect(screen.getByRole('tab', { name: 'Статистика' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByText('70%')).toBeTruthy();

    const friendsControlsId = screen.getByRole('tab', { name: 'Друзья' }).getAttribute('aria-controls');
    const friendsPanel = document.getElementById(friendsControlsId ?? '');
    expect(friendsPanel?.hasAttribute('hidden')).toBe(true);
    expect(within(friendsPanel as HTMLElement).getByTestId('presence-panel').textContent).toBe('user-1');
  });

  it('shows incoming count badge and switches to friends content', async () => {
    const user = userEvent.setup();
    renderTabs({ incomingCount: 2 });

    const friendsTab = screen.getByRole('tab', { name: 'Друзья, входящих заявок: 2' });
    expect(within(friendsTab).getByText('2')).toBeTruthy();

    await user.click(friendsTab);

    expect(friendsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Друзья, входящих заявок: 2' })).toBeTruthy();
    expect(screen.getByTestId('presence-panel').textContent).toBe('user-1');
  });
});
