import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { FriendView } from '../../../model';

import { FriendsListSection } from './index';

const FRIENDS: FriendView[] = [
  { userId: 'f-1', displayName: 'Алиса', online: true },
  { userId: 'f-2', displayName: 'Борис', online: false },
];

const renderSection = (inviteError: { friendUserId: string | null; messageKey: 'friends.error.network' } | null) =>
  render(
    <I18nTestProvider>
      <FriendsListSection
        friends={FRIENDS}
        outgoingInvite={null}
        activeInviteUserId={null}
        isInviteSending={false}
        sendingFriendUserId={null}
        isCancellingInvite={false}
        inviteError={inviteError}
        onInvite={vi.fn()}
        onCancelInvite={vi.fn()}
        onRetryInvite={vi.fn()}
        onRequestRemove={vi.fn()}
      />
    </I18nTestProvider>,
  );

describe('FriendsListSection', () => {
  it('renders labelled section with rows and places error only on target row when present', () => {
    renderSection({ friendUserId: 'f-2', messageKey: 'friends.error.network' });
    expect(screen.getByRole('region', { name: 'Список друзей' })).toBeTruthy();
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0]).queryByRole('alert')).toBeNull();
    expect(within(rows[1]).getByRole('alert')).toBeTruthy();
  });

  it('falls back to first row when error target is not in list, and renders no error when null', () => {
    const fallbackView = renderSection({ friendUserId: 'missing', messageKey: 'friends.error.network' });
    const fallbackRows = screen.getAllByRole('listitem');
    expect(within(fallbackRows[0]).getByRole('alert')).toBeTruthy();
    expect(within(fallbackRows[1]).queryByRole('alert')).toBeNull();
    fallbackView.unmount();

    renderSection(null);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
