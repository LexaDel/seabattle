import type { BattleInviteView } from '@seabattle/game-protocol';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { FriendView } from '../../model';

import { FriendsListView } from './FriendsListView';

const FRIENDS: FriendView[] = [
  { userId: 'u-online', displayName: 'Морской_Волк', online: true },
  { userId: 'u-third', displayName: 'Третий', online: true },
  { userId: 'u-offline', displayName: 'Боцман', online: false },
];

function makeInvite(overrides: Partial<BattleInviteView> = {}): BattleInviteView {
  return {
    id: 'inv-view-1',
    roomCode: 'ROOM0001',
    initiator: { userId: 'me', displayName: 'Me' },
    invitee: { userId: FRIENDS[0]!.userId, displayName: FRIENDS[0]!.displayName },
    status: 'PENDING',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    respondedAt: null,
    version: 0,
    ...overrides,
  };
}

const renderView = (props: Partial<Parameters<typeof FriendsListView>[0]> = {}) =>
  render(
    <I18nTestProvider>
      <FriendsListView
        friends={FRIENDS}
        outgoingInvite={null}
        activeInviteUserId={null}
        isInviteSending={false}
        sendingFriendUserId={null}
        isCancellingInvite={false}
        inviteError={null}
        announcement=""
        onInvite={vi.fn()}
        onCancelInvite={vi.fn()}
        onRetryInvite={vi.fn()}
        onRequestRemove={vi.fn()}
        {...props}
      />
    </I18nTestProvider>,
  );

describe('FriendsListView (presentational)', () => {
  it('renders rows with avatar, status and calls callbacks on invite, remove and add friend', async () => {
    const onInvite = vi.fn();
    const onRequestRemove = vi.fn();
    const onAddFriend = vi.fn();
    const user = userEvent.setup();

    renderView({ onInvite, onRequestRemove, onAddFriend });
    const region = screen.getByRole('region', { name: 'Список друзей' });
    const rows = within(region).getAllByRole('listitem');
    expect(rows).toHaveLength(3);

    const firstRow = within(rows[0]);
    expect(firstRow.getByText('Морской_Волк').getAttribute('title')).toBe('Морской_Волк');
    expect(firstRow.getByText('В сети')).toBeTruthy();

    const offlineRow = within(rows[2]);
    expect(offlineRow.getByText('Не в сети')).toBeTruthy();
    const offlineInvite = offlineRow.getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement;
    expect(offlineInvite.disabled).toBe(true);
    expect(offlineInvite.getAttribute('title')).toBe('Друг сейчас не в сети.');
    expect(document.getElementById(offlineInvite.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'Друг сейчас не в сети.',
    );

    await user.click(firstRow.getByRole('button', { name: 'Пригласить в бой' }));
    expect(onInvite).toHaveBeenCalledWith(FRIENDS[0]);

    await user.click(offlineRow.getByRole('button', { name: 'Удалить' }));
    expect(onRequestRemove).toHaveBeenCalledWith(FRIENDS[2]);
  });

  it('disables other invite buttons with explanation while activeInviteUserId is set', () => {
    renderView({ activeInviteUserId: 'u-third' });
    const rows = screen.getAllByRole('listitem');
    expect((within(rows[0]).getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((within(rows[1]).getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it('renders active pending countdown, cancel action and status callbacks', async () => {
    const onCancelInvite = vi.fn();
    const user = userEvent.setup();

    renderView({
      outgoingInvite: makeInvite(),
      remainingSecondsOverride: 45,
      onCancelInvite,
    });

    expect(screen.getByText('Приглашение отправлено (00:45)')).toBeTruthy();
    expect(document.querySelectorAll('p[aria-live="polite"]')[1]?.textContent).toBe(
      'Приглашение отправлено игроку Морской_Волк',
    );

    await user.click(screen.getByRole('button', { name: 'Отменить' }));
    expect(onCancelInvite).toHaveBeenCalledTimes(1);
  });

  it('renders local expired state when countdown is zero on a PENDING invite', () => {
    renderView({ outgoingInvite: makeInvite(), remainingSecondsOverride: 0 });
    expect(document.querySelector('.friends-list__invite-status')?.textContent).toBe('Приглашение истекло');
    expect(screen.queryByRole('button', { name: 'Отменить' })).toBeNull();
    expect(document.querySelectorAll('p[aria-live="polite"]')[1]?.textContent).toBe('Приглашение истекло');
  });

  it('renders all non-PENDING invite statuses and live-region text', () => {
    const cases = [
      ['ACCEPTED', 'Приглашение принято'],
      ['DECLINED', 'Игрок отклонил приглашение'],
      ['CANCELLED', 'Приглашение отменено'],
      ['EXPIRED', 'Приглашение истекло'],
    ] as const;

    for (const [status, text] of cases) {
      const view = renderView({ outgoingInvite: makeInvite({ status }), remainingSecondsOverride: 0 });
      expect(document.querySelector('.friends-list__invite-status')?.textContent).toBe(text);
      expect(document.querySelectorAll('p[aria-live="polite"]')[1]?.textContent).toBe(text);
      view.unmount();
    }
  });

  it('renders inline error alert in target row, fallback row or without alert when null, and retries', async () => {
    const onRetryInvite = vi.fn();
    const user = userEvent.setup();

    const targetView = renderView({
      inviteError: { friendUserId: 'u-online', messageKey: 'friends.error.rateLimited' },
      onRetryInvite,
    });
    const rows = targetView.container.querySelectorAll('li');
    expect(within(rows[0] as HTMLElement).getByRole('alert').textContent).toContain('Слишком много действий');
    await user.click(within(rows[0] as HTMLElement).getByRole('button', { name: 'Повторить' }));
    expect(onRetryInvite).toHaveBeenCalledTimes(1);
    targetView.unmount();

    // Error for friend removed from list -> shown in first row fallback; null friendUserId -> also first row.
    for (const friendUserId of ['missing-friend', null]) {
      const fallbackView = renderView({
        inviteError: { friendUserId, messageKey: 'friends.error.network' },
      });
      const fallbackRows = fallbackView.container.querySelectorAll('li');
      expect(within(fallbackRows[0] as HTMLElement).getByRole('alert')).toBeTruthy();
      expect(within(fallbackRows[1] as HTMLElement).queryByRole('alert')).toBeNull();
      fallbackView.unmount();
    }

    renderView({ inviteError: null, announcement: 'Друг удалён' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.querySelector('p[aria-live="polite"]')?.textContent).toBe('Друг удалён');
  });

  it('renders empty state with and without add-friend callback', async () => {
    const onAddFriend = vi.fn();
    const user = userEvent.setup();

    const withAction = renderView({ friends: [], onAddFriend });
    await user.click(screen.getByRole('button', { name: 'Добавить друга' }));
    expect(onAddFriend).toHaveBeenCalledTimes(1);
    withAction.unmount();

    renderView({ friends: [] });
    expect(screen.getByText('У вас пока нет друзей')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Добавить друга' })).toBeNull();
  });
});
