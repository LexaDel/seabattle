import { ApiError } from '@/shared/api';
import { I18nTestProvider, TEST_TOKENS, createDeferred, seedAuthTokens } from '@/test/authTestUtils';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendView, FriendsOverview } from '../../model';

import { getFriends, removeFriend } from '../../api/friendsApi';
import { FriendsList } from './index';

vi.mock('../../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

const FRIENDS: FriendView[] = [
  { userId: 'u-online', displayName: 'Морской_Волк', online: true },
  { userId: 'u-offline', displayName: 'Боцман', online: false },
];

const createOverview = (friends: FriendView[] = FRIENDS): FriendsOverview => ({
  friends: friends.map((friend) => ({ ...friend })),
  incoming: [],
  outgoing: [],
});

const getLiveRegion = () => document.querySelector('p.friends-list__sr-only')?.textContent;

describe('FriendsList', () => {
  let queryClient: QueryClient;
  let overview: FriendsOverview;

  const renderList = (props: Partial<Parameters<typeof FriendsList>[0]> = {}) =>
    render(
      <I18nTestProvider>
        <QueryClientProvider client={queryClient}>
          <FriendsList {...props} />
        </QueryClientProvider>
      </I18nTestProvider>,
    );

  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
    seedAuthTokens(TEST_TOKENS);
    overview = createOverview();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.mocked(getFriends).mockImplementation(async () => overview);
    vi.mocked(removeFriend).mockImplementation(async (_token, friendId) => {
      overview = {
        ...overview,
        friends: overview.friends.filter((friend) => friend.userId !== friendId),
      };
      return undefined;
    });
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

  it('calls onInvite for online friends and works without onInvite callback', async () => {
    const user = userEvent.setup();
    const onInvite = vi.fn();
    renderList({ onInvite });

    await screen.findByRole('region', { name: 'Список друзей' });
    const rows = screen.getAllByRole('listitem');
    await user.click(within(rows[0]).getByRole('button', { name: 'Пригласить в бой' }));
    expect(onInvite).toHaveBeenCalledTimes(1);
    expect(onInvite).toHaveBeenCalledWith(FRIENDS[0]);
  });

  it('works when onInvite is not provided', async () => {
    const user = userEvent.setup();
    renderList();

    await screen.findByRole('region', { name: 'Список друзей' });
    await user.click(screen.getAllByRole('button', { name: 'Пригласить в бой' })[0]);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('disables other online invite buttons with explanation while an invite is active', async () => {
    const threeFriends: FriendView[] = [...FRIENDS, { userId: 'u-third', displayName: 'Третий', online: true }];
    overview = createOverview(threeFriends);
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

  it('opens confirmation modal on Remove and does not delete friend before confirmation', async () => {
    const user = userEvent.setup();
    renderList();

    const list = await screen.findByRole('region', { name: 'Список друзей' });
    const offlineRow = within(list).getByText('Боцман').closest('li') as HTMLElement;
    const removeTrigger = within(offlineRow).getByRole('button', { name: 'Удалить' });
    await user.click(removeTrigger);

    const dialog = screen.getByRole('dialog', { name: 'Удалить друга?' });
    expect(dialog.querySelector('strong')?.textContent).toBe('Боцман');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Отмена' }));
    expect(within(list).getByText('Боцман')).toBeTruthy();
    expect(removeFriend).not.toHaveBeenCalled();
  });

  it('deletes friend only after confirmed 204, removes row, announces and focuses list', async () => {
    const deferred = createDeferred<void>();
    vi.mocked(removeFriend).mockReturnValueOnce(deferred.promise);
    const user = userEvent.setup();
    renderList();

    const list = await screen.findByRole('region', { name: 'Список друзей' });
    const offlineRow = within(list).getByText('Боцман').closest('li') as HTMLElement;
    await user.click(within(offlineRow).getByRole('button', { name: 'Удалить' }));

    const dialog = screen.getByRole('dialog', { name: 'Удалить друга?' });
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }));

    expect(removeFriend).toHaveBeenCalledWith(TEST_TOKENS.accessToken, 'u-offline');
    expect(screen.getByRole('dialog', { name: 'Удалить друга?' })).toBeTruthy();
    expect(within(list).getByText('Боцман')).toBeTruthy();

    overview = { ...overview, friends: overview.friends.filter((f) => f.userId !== 'u-offline') };
    await act(async () => {
      deferred.resolve(undefined);
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
    });
    expect(within(list).queryByText('Боцман')).toBeNull();
    expect(within(list).getByText('Морской_Волк')).toBeTruthy();
    expect(getLiveRegion()).toBe('Друг удалён: Боцман');
    expect(document.activeElement).toBe(list);
  });

  it('focuses empty state after deleting the last friend', async () => {
    overview = createOverview([FRIENDS[1]]);
    const user = userEvent.setup();
    renderList();

    await screen.findByRole('region', { name: 'Список друзей' });
    await user.click(screen.getByRole('button', { name: 'Удалить' }));
    const dialog = screen.getByRole('dialog', { name: 'Удалить друга?' });
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }));

    await screen.findByText('У вас пока нет друзей');
    await waitFor(() => {
      expect(document.activeElement).toBe(document.querySelector('.friends-list--empty'));
    });
    expect(getLiveRegion()).toBe('Друг удалён: Боцман');
    expect(screen.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
  });

  it('keeps row and open modal on delete error without false removal, then retries successfully', async () => {
    vi.mocked(removeFriend)
      .mockRejectedValueOnce(new ApiError('Network', 0, ERROR_CODES.NETWORK_ERROR))
      .mockImplementationOnce(async (_token, friendId) => {
        overview = {
          ...overview,
          friends: overview.friends.filter((friend) => friend.userId !== friendId),
        };
        return undefined;
      });
    const user = userEvent.setup();
    renderList();

    const list = await screen.findByRole('region', { name: 'Список друзей' });
    await user.click(screen.getAllByRole('button', { name: 'Удалить' })[0]);

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Удалить' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Не удалось подключиться к серверу');
    expect(screen.getByRole('dialog', { name: 'Удалить друга?' })).toBeTruthy();
    expect(within(list).getByText('Морской_Волк')).toBeTruthy();
    expect(getLiveRegion()).toBe('');

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Удалить' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
    });
    expect(within(list).queryByText('Морской_Волк')).toBeNull();
    expect(within(list).getByText('Боцман')).toBeTruthy();
  });

  it('cancels deletion without calling API and restores focus to row remove button', async () => {
    const user = userEvent.setup();
    renderList();

    const list = await screen.findByRole('region', { name: 'Список друзей' });
    const offlineRow = within(list).getByText('Боцман').closest('li') as HTMLElement;
    const trigger = within(offlineRow).getByRole('button', { name: 'Удалить' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Удалить друга?' });
    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
    });
    expect(within(list).getByText('Боцман')).toBeTruthy();
    expect(removeFriend).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
  });

  it('renders empty state with and without add-friend action', async () => {
    overview = createOverview([]);
    const user = userEvent.setup();
    const onAddFriend = vi.fn();
    renderList({ onAddFriend });

    await screen.findByText('У вас пока нет друзей');
    expect(screen.queryByRole('region')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Добавить друга' }));
    expect(onAddFriend).toHaveBeenCalledTimes(1);
  });

  it('renders empty state without add button when onAddFriend is not passed', async () => {
    overview = createOverview([]);
    renderList();

    await screen.findByText('У вас пока нет друзей');
    expect(screen.queryByRole('button', { name: 'Добавить друга' })).toBeNull();
  });
});
