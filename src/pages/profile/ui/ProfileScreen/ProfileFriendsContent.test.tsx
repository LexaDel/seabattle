import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ProfileFriendsContent } from './ProfileFriendsContent';

vi.mock('@/features/friends', () => ({
  PresenceVisibilityPanel: ({ userId }: { userId: string }) => <div data-testid="presence-panel">{userId}</div>,
  AddFriendModal: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Модалка добавления">
      <button type="button" onClick={onClose}>
        Закрыть модалку
      </button>
    </div>
  ),
  FriendRequestsPanel: () => <div data-testid="friend-requests-panel" />,
  FriendsList: () => <div data-testid="friends-list" />,
}));

describe('ProfileFriendsContent', () => {
  it('renders presence panel, requests and friends list blocks for the given user', () => {
    const { rerender } = render(
      <I18nTestProvider>
        <ProfileFriendsContent userId="user-1" />
      </I18nTestProvider>,
    );

    expect(screen.getByTestId('presence-panel').textContent).toBe('user-1');
    expect(screen.getByTestId('friend-requests-panel')).toBeTruthy();
    expect(screen.getByTestId('friends-list')).toBeTruthy();

    rerender(
      <I18nTestProvider>
        <ProfileFriendsContent userId="user-2" />
      </I18nTestProvider>,
    );
    expect(screen.getByTestId('presence-panel').textContent).toBe('user-2');
  });

  it('opens and closes the add friend modal from the trigger button', async () => {
    const user = userEvent.setup();
    render(
      <I18nTestProvider>
        <ProfileFriendsContent userId="user-1" />
      </I18nTestProvider>,
    );

    expect(screen.queryByRole('dialog', { name: 'Модалка добавления' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Добавить друга' }));
    expect(screen.getByRole('dialog', { name: 'Модалка добавления' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Закрыть модалку' }));
    expect(screen.queryByRole('dialog', { name: 'Модалка добавления' })).toBeNull();
  });
});
