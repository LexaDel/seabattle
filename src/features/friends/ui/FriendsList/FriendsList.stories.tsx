import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { fn, userEvent, waitFor, within } from 'storybook/test';
import { expect } from 'storybook/test';

import type { FriendView } from '../../model';

import { FriendsList } from './FriendsList';

const STORY_TOKENS = { accessToken: 'story-access', refreshToken: 'story-refresh' };

const MIXED_FRIENDS: FriendView[] = [
  { userId: 'friend-1', displayName: 'Морской_Волк', online: true },
  { userId: 'friend-2', displayName: 'Капитан_Немо', online: true },
  { userId: 'friend-3', displayName: 'Боцман', online: false },
];

const LONG_NAME_FRIENDS: FriendView[] = [
  { userId: 'friend-long-1', displayName: 'ОченьДлинноеИмяИгрокаДляПроверки', online: true },
  { userId: 'friend-long-2', displayName: 'AnotherExtremelyLongPlayerName', online: false },
];

const FriendsOverviewMockProvider: FC<{
  friends: FriendView[];
  failDeleteOnce?: boolean;
  children: ReactNode;
}> = ({ friends, failDeleteOnce = false, children }) => {
  const { setTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);

    let currentFriends = friends.map((friend) => ({ ...friend }));
    let deleteFailed = false;

    const cleanupFetchMock = installStoryFetchMock(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.endsWith('/friends') && method === 'GET') {
        await new Promise((resolve) => setTimeout(resolve, 80));
        return new Response(
          JSON.stringify({ success: true, data: { friends: currentFriends, incoming: [], outgoing: [] } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('/friends/') && method === 'DELETE') {
        if (failDeleteOnce && !deleteFailed) {
          deleteFailed = true;
          throw new TypeError('Failed to fetch');
        }
        const friendId = decodeURIComponent(url.split('/').pop() ?? '');
        await new Promise((resolve) => setTimeout(resolve, 150));
        currentFriends = currentFriends.filter((friend) => friend.userId !== friendId);
        return new Response(null, { status: 204 });
      }

      return null;
    });

    return () => {
      cleanupFetchMock();
      if (previousTokens !== null) {
        setTokens(previousTokens);
      }
    };
  }, [friends, failDeleteOnce, setTokens]);

  return <>{children}</>;
};

const meta = {
  title: 'Features/Friends/FriendsList',
  component: FriendsList,
  args: {
    onInvite: fn(),
    onAddFriend: fn(),
  },
  parameters: {
    friendsFixture: MIXED_FRIENDS as FriendView[],
  },
  decorators: [
    (Story, context) => (
      <FriendsOverviewMockProvider
        friends={(context.parameters.friendsFixture as FriendView[]) ?? MIXED_FRIENDS}
        failDeleteOnce={Boolean(context.parameters.friendsFailDeleteOnce)}
      >
        <div style={{ maxWidth: 760 }}>
          <Story />
        </div>
      </FriendsOverviewMockProvider>
    ),
  ],
} satisfies Meta<typeof FriendsList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await canvas.findByRole('region', { name: 'Список друзей' });
    await expect(canvas.getAllByText('В сети')).toHaveLength(2);
    await expect(canvas.getByText('Не в сети')).toBeVisible();

    const offlineRow = canvas.getByText('Боцман').closest('li') as HTMLElement;
    await expect(within(offlineRow).getByRole('button', { name: 'Пригласить в бой' })).toBeDisabled();

    const onlineRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    await userEvent.click(within(onlineRow).getByRole('button', { name: 'Пригласить в бой' }));
    await expect(args.onInvite).toHaveBeenCalledTimes(1);

    // Remove opens confirmation, Escape cancels without deleting
    const offlineRemove = within(offlineRow).getByRole('button', { name: 'Удалить' });
    await userEvent.click(offlineRemove);
    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    await expect(dialog.querySelector('strong')).toHaveTextContent('Боцман');
    await expect(canvas.getByText('Боцман')).toBeVisible();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(body.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
    });
    await expect(canvas.getByText('Боцман')).toBeVisible();
  },
};

export const RemoveFriendConfirmed: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await canvas.findByRole('region', { name: 'Список друзей' });
    const offlineRow = canvas.getByText('Боцман').closest('li') as HTMLElement;
    await userEvent.click(within(offlineRow).getByRole('button', { name: 'Удалить' }));

    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }));

    await waitFor(() => {
      expect(body.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
      expect(canvas.queryByText('Боцман')).toBeNull();
    });
    await expect(canvas.getByText('Морской_Волк')).toBeVisible();
  },
};

export const RemoveFriendErrorAndRetry: Story = {
  parameters: {
    friendsFailDeleteOnce: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await canvas.findByRole('region', { name: 'Список друзей' });
    const offlineRow = canvas.getByText('Боцман').closest('li') as HTMLElement;
    await userEvent.click(within(offlineRow).getByRole('button', { name: 'Удалить' }));

    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }));

    await expect(await body.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу');
    await expect(dialog).toBeVisible();
    await expect(offlineRow).toBeVisible();
    await expect(canvas.getByText('Боцман')).toBeVisible();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }));

    await waitFor(
      () => {
        expect(body.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
        expect(canvas.queryByText('Боцман')).toBeNull();
      },
      { timeout: 3000 },
    );
  },
};

export const LongNamesDesktop: Story = {
  parameters: {
    friendsFixture: LONG_NAME_FRIENDS,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    await expect(canvas.getByText('ОченьДлинноеИмяИгрокаДляПроверки')).toBeVisible();
    await expect(canvas.getByText('AnotherExtremelyLongPlayerName')).toBeVisible();
  },
};

export const KeyboardRemoveFlow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    const listRegion = await canvas.findByRole('region', { name: 'Список друзей' }, { timeout: 3000 });
    const offlineRow = canvas.getByText('Боцман').closest('li') as HTMLElement;
    const trigger = within(offlineRow).getByRole('button', { name: 'Удалить' });
    trigger.focus();
    await expect(trigger).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    const cancel = within(dialog).getByRole('button', { name: 'Отмена' });
    await waitFor(() => expect(cancel).toHaveFocus());

    await userEvent.tab();
    const confirm = within(dialog).getByRole('button', { name: 'Удалить' });
    await expect(confirm).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    await waitFor(
      () => {
        expect(body.queryByRole('dialog', { name: 'Удалить друга?' })).toBeNull();
        expect(within(listRegion).queryByText('Боцман')).toBeNull();
      },
      { timeout: 3000 },
    );

    await expect(listRegion).toHaveFocus();
    const liveRegion = canvasElement.querySelector('p.friends-list__sr-only');
    await waitFor(() => expect(liveRegion?.textContent).toBe('Друг удалён: Боцман'), { timeout: 3000 });
  },
};

export const InviteInProgress: Story = {
  args: {
    activeInviteUserId: 'friend-1',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    const activeRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    const otherOnlineRow = canvas.getByText('Капитан_Немо').closest('li') as HTMLElement;

    await expect(within(activeRow).getByRole('button', { name: 'Пригласить в бой' })).toBeEnabled();
    await expect(within(otherOnlineRow).getByRole('button', { name: 'Пригласить в бой' })).toBeDisabled();
  },
};

export const Empty: Story = {
  parameters: {
    friendsFixture: [] as FriendView[],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText('У вас пока нет друзей')).toBeVisible();
    const addButton = canvas.getByRole('button', { name: 'Добавить друга' });
    await userEvent.click(addButton);
    await expect(args.onAddFriend).toHaveBeenCalledTimes(1);
  },
};

export const LongNamesMobile: Story = {
  parameters: {
    friendsFixture: LONG_NAME_FRIENDS,
    viewport: { defaultViewport: 'mobile360' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    await expect(canvas.getByText('ОченьДлинноеИмяИгрокаДляПроверки')).toBeVisible();
    await expect(canvas.getByText('AnotherExtremelyLongPlayerName')).toBeVisible();
    expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.ownerDocument.defaultView?.innerWidth ?? 360,
    );
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Список друзей' });

    await expect(canvas.getAllByText('В сети')).toHaveLength(2);
    await expect(canvas.getByText('Не в сети')).toBeVisible();
  },
};
