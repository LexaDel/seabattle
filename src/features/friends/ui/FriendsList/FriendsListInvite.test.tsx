import { SocketRequestError } from '@/shared/api';
import { I18nTestProvider, TEST_TOKENS, TEST_USER, createDeferred, seedAuthTokens } from '@/test/authTestUtils';
import { ERROR_CODES, type BattleInviteView } from '@seabattle/game-protocol';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FriendView, FriendsOverview } from '../../model';

import { cancelBattleInvite } from '../../api/cancelBattleInvite';
import { getFriends, removeFriend } from '../../api/friendsApi';
import { sendBattleInviteToFriend } from '../../api/sendBattleInviteToFriend';
import { applyOutgoingBattleInvite } from '../../model';
import { FriendsList } from './index';

vi.mock('../../api/friendsApi', () => ({
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  getFriends: vi.fn(),
  removeFriend: vi.fn(),
  sendFriendRequest: vi.fn(),
  setPresenceMode: vi.fn(),
}));

vi.mock('../../api/sendBattleInviteToFriend', () => ({
  sendBattleInviteToFriend: vi.fn(),
}));

vi.mock('../../api/cancelBattleInvite', () => ({
  cancelBattleInvite: vi.fn(),
}));

const FRIENDS: FriendView[] = [
  { userId: 'u-online', displayName: 'Морской_Волк', online: true },
  { userId: 'u-second', displayName: 'Капитан', online: true },
  { userId: 'u-offline', displayName: 'Боцман', online: false },
];

const makeInvite = (overrides: Partial<BattleInviteView> = {}): BattleInviteView => ({
  id: 'inv-ui-1',
  roomCode: 'ROOM0001',
  initiator: { userId: TEST_USER.id, displayName: TEST_USER.displayName },
  invitee: { userId: FRIENDS[0]!.userId, displayName: FRIENDS[0]!.displayName },
  status: 'PENDING',
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  respondedAt: null,
  version: 0,
  ...overrides,
});

const getInviteLiveRegion = () => document.querySelectorAll('p[aria-live="polite"]')[1]?.textContent;
const getStatusRowText = () => document.querySelector('.friends-list__invite-status')?.textContent;

describe('FriendsList container battle invite integration', () => {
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
    overview = { friends: FRIENDS.map((f) => ({ ...f })), incoming: [], outgoing: [] };
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.mocked(getFriends).mockImplementation(async () => overview);
    vi.mocked(removeFriend).mockResolvedValue(undefined);
  });

  it('sends invite with currentUserId, shows timer and Cancel in row, disables other invites and cancels', async () => {
    vi.mocked(sendBattleInviteToFriend).mockResolvedValueOnce(makeInvite());
    vi.mocked(cancelBattleInvite).mockResolvedValueOnce(makeInvite({ status: 'CANCELLED', version: 1 }));
    const user = userEvent.setup();

    renderList({ currentUserId: TEST_USER.id });
    const list = await screen.findByRole('region', { name: 'Список друзей' });
    const rows = within(list).getAllByRole('listitem');

    await user.click(within(rows[0]).getByRole('button', { name: 'Пригласить в бой' }));

    await waitFor(() => {
      expect(within(rows[0]).getByRole('button', { name: 'Отменить' })).toBeTruthy();
    });
    expect(sendBattleInviteToFriend).toHaveBeenCalledWith({ inviteeId: 'u-online', currentUserId: TEST_USER.id });
    expect(within(rows[0]).getByText(/Приглашение отправлено \(/)).toBeTruthy();

    const secondInvite = within(rows[1]).getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement;
    expect(secondInvite.disabled).toBe(true);
    expect(secondInvite.getAttribute('title')).toBe('Сначала дождитесь ответа на текущее приглашение');
    expect(getInviteLiveRegion()).toBe('Приглашение отправлено игроку Морской_Волк');

    await user.click(within(rows[0]).getByRole('button', { name: 'Отменить' }));
    await waitFor(() => {
      expect(within(rows[0]).getByText('Приглашение отменено')).toBeTruthy();
    });
    expect(cancelBattleInvite).toHaveBeenCalledWith('inv-ui-1');
    expect((within(rows[1]).getByRole('button', { name: 'Пригласить в бой' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it('shows sending pending label, disables buttons and blocks rapid double-click', async () => {
    const deferred = createDeferred<BattleInviteView>();
    vi.mocked(sendBattleInviteToFriend).mockReturnValueOnce(deferred.promise);
    const user = userEvent.setup();

    renderList({ currentUserId: TEST_USER.id });
    await screen.findByRole('region', { name: 'Список друзей' });
    const firstButton = screen.getAllByRole('button', { name: 'Пригласить в бой' })[0]!;

    await user.click(firstButton);
    const sendingButton = await screen.findByRole('button', { name: 'Отправляем…' });
    expect((sendingButton as HTMLButtonElement).disabled).toBe(true);
    expect(firstButton.closest('li')?.getAttribute('aria-busy')).toBe('true');

    const otherButtons = screen.getAllByRole('button', { name: 'Пригласить в бой' });
    const otherEnabledRowButton = otherButtons.find((btn) => btn !== sendingButton) as HTMLButtonElement;
    expect(otherEnabledRowButton.disabled).toBe(true);

    await user.click(sendingButton);
    expect(sendBattleInviteToFriend).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve(makeInvite());
    });
    await screen.findByRole('button', { name: 'Отменить' });
  });

  it('shows inline localized error on send failure and retries successfully via Retry button', async () => {
    vi.mocked(sendBattleInviteToFriend)
      .mockRejectedValueOnce(new SocketRequestError('Friend is offline', ERROR_CODES.FRIEND_OFFLINE))
      .mockResolvedValueOnce(makeInvite());
    const user = userEvent.setup();

    renderList({ currentUserId: TEST_USER.id });
    await screen.findByRole('region', { name: 'Список друзей' });
    await user.click(screen.getAllByRole('button', { name: 'Пригласить в бой' })[0]!);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Друг сейчас не в сети.');
    expect(screen.getByText('Морской_Волк')).toBeTruthy();

    await user.click(within(alert).getByRole('button', { name: 'Повторить' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(sendBattleInviteToFriend).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/Приглашение отправлено \(/)).toBeTruthy();
  });

  it('updates row status from realtime cache pushes for DECLINED, EXPIRED and opens lobby once on ACCEPTED', async () => {
    vi.mocked(sendBattleInviteToFriend).mockResolvedValueOnce(makeInvite());
    const onOpenOnlineLobby = vi.fn();
    const user = userEvent.setup();

    renderList({ currentUserId: TEST_USER.id, onOpenOnlineLobby });
    await screen.findByRole('region', { name: 'Список друзей' });
    await user.click(screen.getAllByRole('button', { name: 'Пригласить в бой' })[0]!);
    await screen.findByRole('button', { name: 'Отменить' });

    act(() => {
      applyOutgoingBattleInvite(queryClient, makeInvite({ status: 'DECLINED', version: 1 }));
    });
    await waitFor(() => expect(getStatusRowText()).toBe('Игрок отклонил приглашение'));
    expect(getInviteLiveRegion()).toBe('Игрок отклонил приглашение');
    expect(onOpenOnlineLobby).not.toHaveBeenCalled();

    vi.mocked(sendBattleInviteToFriend).mockResolvedValueOnce(makeInvite({ id: 'inv-ui-2' }));
    await user.click(screen.getAllByRole('button', { name: 'Пригласить в бой' })[0]!);
    await screen.findByRole('button', { name: 'Отменить' });
    act(() => {
      applyOutgoingBattleInvite(queryClient, makeInvite({ id: 'inv-ui-2', status: 'EXPIRED', version: 1 }));
    });
    await waitFor(() => expect(getStatusRowText()).toBe('Приглашение истекло'));
    expect(onOpenOnlineLobby).not.toHaveBeenCalled();

    vi.mocked(sendBattleInviteToFriend).mockResolvedValueOnce(makeInvite({ id: 'inv-ui-3' }));
    await user.click(screen.getAllByRole('button', { name: 'Пригласить в бой' })[0]!);
    await screen.findByRole('button', { name: 'Отменить' });
    act(() => {
      applyOutgoingBattleInvite(queryClient, makeInvite({ id: 'inv-ui-3', status: 'ACCEPTED', version: 1 }));
    });
    await waitFor(() => expect(getStatusRowText()).toBe('Приглашение принято'));
    expect(onOpenOnlineLobby).toHaveBeenCalledTimes(1);
  });
});
