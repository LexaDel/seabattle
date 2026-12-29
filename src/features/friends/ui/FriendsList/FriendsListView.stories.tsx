import type { BattleInviteStatusView, BattleInviteView } from '@seabattle/game-protocol';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, userEvent, within } from 'storybook/test';

import type { FriendView } from '../../model';

import { FriendsListView } from './FriendsListView';

const FRIENDS: FriendView[] = [
  { userId: 'friend-1', displayName: 'Морской_Волк', online: true },
  { userId: 'friend-2', displayName: 'Капитан_Немо', online: true },
  { userId: 'friend-3', displayName: 'Боцман', online: false },
];

const LONG_NAME_FRIENDS: FriendView[] = [
  { userId: 'friend-long-1', displayName: 'ОченьДлинноеИмяИгрокаДляПроверки', online: true },
  { userId: 'friend-long-2', displayName: 'AnotherExtremelyLongPlayerName', online: false },
];

function makeInviteFixture(status: BattleInviteStatusView = 'PENDING'): BattleInviteView {
  return {
    id: 'story-invite-1',
    roomCode: 'ROOMST01',
    initiator: { userId: 'story-user', displayName: 'Игрок' },
    invitee: { userId: FRIENDS[0]!.userId, displayName: FRIENDS[0]!.displayName },
    status,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 45_000).toISOString(),
    respondedAt: status === 'PENDING' ? null : new Date().toISOString(),
    version: status === 'PENDING' ? 0 : 1,
  };
}

const meta = {
  title: 'Features/Friends/FriendsListView',
  component: FriendsListView,
  args: {
    friends: FRIENDS,
    outgoingInvite: null,
    activeInviteUserId: null,
    isInviteSending: false,
    sendingFriendUserId: null,
    isCancellingInvite: false,
    inviteError: null,
    announcement: '',
    onInvite: fn(),
    onCancelInvite: fn(),
    onRetryInvite: fn(),
    onRequestRemove: fn(),
    onAddFriend: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 760 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FriendsListView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    const onlineRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    await userEvent.click(within(onlineRow).getByRole('button', { name: 'Пригласить в бой' }));
    await expect(args.onInvite).toHaveBeenCalledWith(FRIENDS[0]);

    const offlineRow = canvas.getByText('Боцман').closest('li') as HTMLElement;
    await userEvent.click(within(offlineRow).getByRole('button', { name: 'Удалить' }));
    await expect(args.onRequestRemove).toHaveBeenCalledWith(FRIENDS[2]);
  },
};

export const InviteSentCountdown: Story = {
  args: {
    outgoingInvite: makeInviteFixture('PENDING'),
    activeInviteUserId: 'friend-1',
    remainingSecondsOverride: 45,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    await expect(canvas.getByText('Приглашение отправлено (00:45)')).toBeVisible();
    const cancelButton = canvas.getByRole('button', { name: 'Отменить' });
    await expect(cancelButton).toBeEnabled();

    const otherRow = canvas.getByText('Капитан_Немо').closest('li') as HTMLElement;
    const otherInvite = within(otherRow).getByRole('button', { name: 'Пригласить в бой' });
    await expect(otherInvite).toBeDisabled();
    await expect(otherInvite).toHaveAttribute('title', 'Сначала дождитесь ответа на текущее приглашение');

    await userEvent.click(cancelButton);
    await expect(args.onCancelInvite).toHaveBeenCalledTimes(1);
  },
};

export const InviteSending: Story = {
  args: {
    isInviteSending: true,
    sendingFriendUserId: 'friend-1',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    await expect(canvas.getByRole('button', { name: 'Отправляем…' })).toBeDisabled();
    const otherRow = canvas.getByText('Капитан_Немо').closest('li') as HTMLElement;
    const otherInvite = within(otherRow).getByRole('button', { name: 'Пригласить в бой' });
    await expect(otherInvite).toBeDisabled();
    await expect(otherInvite).toHaveAttribute('title', 'Дождитесь завершения отправки приглашения');
  },
};

export const InviteDeclined: Story = {
  args: {
    outgoingInvite: makeInviteFixture('DECLINED'),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    expect(canvasElement.querySelector('.friends-list__invite-status')).toHaveTextContent('Игрок отклонил приглашение');
    const activeRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    await expect(within(activeRow).getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();
  },
};

export const InviteAccepted: Story = {
  args: {
    outgoingInvite: makeInviteFixture('ACCEPTED'),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });
    expect(canvasElement.querySelector('.friends-list__invite-status')).toHaveTextContent('Приглашение принято');
  },
};

export const InviteExpired: Story = {
  args: {
    outgoingInvite: makeInviteFixture('EXPIRED'),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });
    expect(canvasElement.querySelector('.friends-list__invite-status')).toHaveTextContent('Приглашение истекло');
  },
};

export const InviteErrorRetry: Story = {
  args: {
    inviteError: { friendUserId: 'friend-1', messageKey: 'friends.error.friendOffline' },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    const activeRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    const alert = within(activeRow).getByRole('alert');
    await expect(alert).toHaveTextContent('Друг сейчас не в сети.');
    await expect(within(activeRow).getByText('Морской_Волк')).toBeVisible();

    await userEvent.click(within(alert).getByRole('button', { name: 'Повторить' }));
    await expect(args.onRetryInvite).toHaveBeenCalledTimes(1);
  },
};

export const InviteCancelled: Story = {
  args: {
    outgoingInvite: makeInviteFixture('CANCELLED'),
    activeInviteUserId: null,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });
    await expect(canvas.getByText('Приглашение отменено', { selector: '.friends-list__invite-status' })).toBeVisible();
    const row = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    await expect(within(row).getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();
  },
};

export const InviteMobile320Light: Story = {
  args: {
    outgoingInvite: makeInviteFixture('PENDING'),
    activeInviteUserId: 'friend-1',
    remainingSecondsOverride: 9,
  },
  globals: {
    theme: 'light',
    viewport: 'mobile320',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    await expect(canvas.getByText('Приглашение отправлено (00:09)')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Отменить' })).toBeVisible();
    expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.ownerDocument.defaultView?.innerWidth ?? 320,
    );
  },
};

export const LongNamesMobileDark: Story = {
  args: {
    friends: LONG_NAME_FRIENDS,
    outgoingInvite: {
      ...makeInviteFixture('PENDING'),
      invitee: { userId: LONG_NAME_FRIENDS[0]!.userId, displayName: LONG_NAME_FRIENDS[0]!.displayName },
    },
    activeInviteUserId: LONG_NAME_FRIENDS[0]!.userId,
    remainingSecondsOverride: 30,
  },
  globals: { viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });
    await expect(canvas.getByText('ОченьДлинноеИмяИгрокаДляПроверки')).toBeVisible();
    expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.ownerDocument.defaultView?.innerWidth ?? 360,
    );
  },
};
