import { I18nTestProvider, QueryTestProvider, TEST_TOKENS, seedAuthTokens } from '@/test/authTestUtils';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendView, FriendsOverview } from '../../model';

import { getFriends } from '../../api/friendsApi';
import { FriendsList } from './index';

vi.mock('../../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const FRIENDS: readonly FriendView[] = [
  { userId: 'u-online', displayName: 'Морской_Волк', online: true },
  { userId: 'u-offline', displayName: 'Боцман', online: false },
];

const createOverview = (friends: readonly FriendView[] = FRIENDS): FriendsOverview => ({
  friends: [...friends],
  incoming: [],
  outgoing: [],
});

const renderList = (props: Partial<Parameters<typeof FriendsList>[0]> = {}) =>
  render(
    <I18nTestProvider>
      <QueryTestProvider>
        <FriendsList {...props} />
      </QueryTestProvider>
    </I18nTestProvider>,
  );

describe('FriendsList', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
    vi.mocked(getFriends).mockResolvedValue(createOverview());
  });

  it('returns nothing while overview is not loaded', () => {
    vi.mocked(getFriends).mockReturnValue(new Promise(() => {}));
    const { container } = renderList();

    expect(container.querySelector('.friends-list')).toBeNull();
  });

  it('renders initials avatar, full name in DOM, text status and action buttons for each friend', async () => {
    renderList();

    const section = await screen.findByRole('region', { name: 'Список друзей' });
    const rows = within(section).getAllByRole('listitem');
    expect(rows).toHaveLength(2);

    const onlineRow = within(rows[0]);
    expect(onlineRow.getByText('Морской_Волк').getAttribute('title')).toBe('Морской_Волк');
    expect(onlineRow.getByText('М')).toBeTruthy();
    expect(onlineRow.getByText('В сети')).toBeTruthy();
    expect((onlineRow.getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement).disabled).toBe(false);
    expect(onlineRow.getByRole('button', { name: 'Удалить' })).toBeTruthy();

    const offlineRow = within(rows[1]);
    expect(offlineRow.getByText('Боцман')).toBeTruthy();
    expect(offlineRow.getByText('Не в сети')).toBeTruthy();

    const offlineInvite = offlineRow.getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement;
    expect(offlineInvite.disabled).toBe(true);
    expect(offlineInvite.getAttribute('title')).toBe('Друг сейчас не в сети.');
    const reasonId = offlineInvite.getAttribute('aria-describedby');
    expect(document.getElementById(reasonId ?? '')?.textContent).toBe('Друг сейчас не в сети.');
    expect(rows[0].querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });

  it('calls onInvite for online friends and onRemove for any friend, never on disabled offline invite', async () => {
    const user = userEvent.setup();
    const onInvite = vi.fn();
    const onRemove = vi.fn();
    renderList({ onInvite, onRemove });

    await screen.findByRole('region', { name: 'Список друзей' });
    const rows = screen.getAllByRole('listitem');

    await user.click(within(rows[0]).getByRole('button', { name: 'Пригласить в бой' }));
    expect(onInvite).toHaveBeenCalledTimes(1);
    expect(onInvite).toHaveBeenCalledWith(FRIENDS[0]);

    await user.click(within(rows[1]).getByRole('button', { name: 'Пригласить в бой' }));
    expect(onInvite).toHaveBeenCalledTimes(1);

    await user.click(within(rows[1]).getByRole('button', { name: 'Удалить' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith(FRIENDS[1]);
  });

  it('works without optional callbacks without crashing', async () => {
    const user = userEvent.setup();
    renderList();

    await screen.findByRole('region', { name: 'Список друзей' });
    const rows = screen.getAllByRole('listitem');
    await user.click(within(rows[0]).getByRole('button', { name: 'Пригласить в бой' }));
    await user.click(within(rows[0]).getByRole('button', { name: 'Удалить' }));
    expect(rows).toHaveLength(2);
  });

  it('disables other online invite buttons with explanation while an invite is active', async () => {
    const threeFriends: readonly FriendView[] = [
      ...FRIENDS,
      { userId: 'u-third', displayName: 'Третий', online: true },
    ];
    vi.mocked(getFriends).mockResolvedValue(createOverview(threeFriends));
    renderList({ activeInviteUserId: 'u-third' });

    await screen.findByRole('region', { name: 'Список друзей' });
    const rows = screen.getAllByRole('listitem');

    const thirdInvite = within(rows[2]).getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement;
    const firstInvite = within(rows[0]).getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement;
    const secondOfflineInvite = within(rows[1]).getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement;

    expect(thirdInvite.disabled).toBe(false);
    expect(secondOfflineInvite.disabled).toBe(true);
    expect(secondOfflineInvite.getAttribute('title')).toBe('Друг сейчас не в сети.');
    expect(firstInvite.disabled).toBe(true);
    expect(firstInvite.getAttribute('title')).toBe('Сначала дождитесь ответа на текущее приглашение');
    const describedBy = firstInvite.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(describedBy)?.textContent).toBe('Сначала дождитесь ответа на текущее приглашение');
  });

  it('renders empty state with and without add-friend action', async () => {
    const user = userEvent.setup();
    const onAddFriend = vi.fn();
    vi.mocked(getFriends).mockResolvedValue(createOverview([]));
    renderList({ onAddFriend });

    await screen.findByText('У вас пока нет друзей');
    expect(screen.queryByRole('region')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Добавить друга' }));
    expect(onAddFriend).toHaveBeenCalledTimes(1);
  });

  it('renders empty state without add button when onAddFriend is not passed', async () => {
    vi.mocked(getFriends).mockResolvedValue(createOverview([]));
    renderList();

    await screen.findByText('У вас пока нет друзей');
    expect(screen.queryByRole('button', { name: 'Добавить друга' })).toBeNull();
    await waitFor(() => {
      expect(screen.queryByText('Морской_Волк')).toBeNull();
    });
  });
});
