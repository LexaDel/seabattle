import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useQueryClient } from '@tanstack/react-query';
import { useLayoutEffect } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import type { FriendRequestView, FriendsOverview } from '../../model';

import { FriendRequestsPanel } from './FriendRequestsPanel';

type Scenario =
  | 'default'
  | 'overview-error'
  | 'action-error'
  | 'loading'
  | 'empty'
  | 'long-names'
  | 'outgoing-light'
  | 'background-error';

const STORY_TOKENS = { accessToken: 'story-access', refreshToken: 'story-refresh' };

const createStoryRequest = (
  id: string,
  senderName: string,
  senderId: string,
  receiverName: string,
  receiverId: string,
): FriendRequestView => ({
  id,
  sender: { userId: senderId, displayName: senderName },
  receiver: { userId: receiverId, displayName: receiverName },
  status: 'PENDING',
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
  respondedAt: null,
});

const DEFAULT_OVERVIEW: FriendsOverview = {
  friends: [],
  incoming: [
    createStoryRequest('in-bob', 'Морской_Волк', 'user-bob', 'Alice', 'user-1'),
    createStoryRequest('in-carol', 'Капитан_Немо', 'user-carol', 'Alice', 'user-1'),
  ],
  outgoing: [createStoryRequest('out-dave', 'Alice', 'user-1', 'Боцман', 'user-dave')],
};

const LONG_NAMES_OVERVIEW: FriendsOverview = {
  friends: [],
  incoming: [createStoryRequest('in-long', 'VeryLongDisplayNameForTestingLayout30', 'user-long', 'Alice', 'user-1')],
  outgoing: [createStoryRequest('out-long', 'Alice', 'user-1', 'AnotherVeryLongPlayerNameForLayout30', 'user-long2')],
};

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const cloneOverview = (value: FriendsOverview): FriendsOverview => ({
  friends: [...value.friends],
  incoming: [...value.incoming],
  outgoing: [...value.outgoing],
});

const FriendRequestsMockProvider: FC<{ scenario: Scenario; children: ReactNode }> = ({ scenario, children }) => {
  const { setTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);

    const initialData: FriendsOverview =
      scenario === 'long-names'
        ? LONG_NAMES_OVERVIEW
        : scenario === 'empty'
          ? { friends: [], incoming: [], outgoing: [] }
          : scenario === 'outgoing-light'
            ? { friends: [], incoming: [], outgoing: DEFAULT_OVERVIEW.outgoing }
            : DEFAULT_OVERVIEW;
    let currentOverview = cloneOverview(initialData);
    let overviewFailedOnce = false;
    let actionFailedOnce = false;
    let overviewCallCount = 0;

    const cleanupFetchMock = installStoryFetchMock(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.endsWith('/friends') && method === 'GET') {
        overviewCallCount += 1;
        if (scenario === 'loading') {
          return new Promise<Response>(() => {});
        }
        if (scenario === 'overview-error' && !overviewFailedOnce) {
          overviewFailedOnce = true;
          throw new TypeError('Failed to fetch');
        }
        if (scenario === 'background-error' && overviewCallCount === 2) {
          throw new TypeError('Failed to fetch');
        }
        await new Promise((resolve) => setTimeout(resolve, 120));
        return jsonResponse(200, { success: true, data: currentOverview });
      }

      if (url.includes('/friends/requests/') && method === 'POST') {
        await new Promise((resolve) => setTimeout(resolve, 180));
        const parts = url.split('/');
        const requestId = decodeURIComponent(parts[parts.length - 2] ?? '');
        const isAccept = url.endsWith('/accept');

        if (scenario === 'action-error' && !actionFailedOnce && isAccept) {
          actionFailedOnce = true;
          return jsonResponse(409, {
            success: false,
            status: 409,
            code: 'ALREADY_FRIENDS',
            message: 'Already friends',
          });
        }

        const target = currentOverview.incoming.find((item) => item.id === requestId);
        if (target === undefined) {
          return jsonResponse(404, { success: false, status: 404, code: 'NOT_FOUND', message: 'Request not found' });
        }

        currentOverview = {
          ...currentOverview,
          incoming: currentOverview.incoming.filter((item) => item.id !== requestId),
          friends: isAccept
            ? [
                ...currentOverview.friends,
                { userId: target.sender.userId, displayName: target.sender.displayName, online: true },
              ]
            : currentOverview.friends,
        };

        if (isAccept) {
          return jsonResponse(200, {
            success: true,
            data: {
              friendship: {
                id: `fs-${requestId}`,
                userId: target.sender.userId,
                displayName: target.sender.displayName,
                createdAt: '2026-12-28T11:00:00.000Z',
              },
            },
          });
        }

        return jsonResponse(200, {
          success: true,
          data: { request: { ...target, status: 'DECLINED' } },
        });
      }

      return null;
    });

    return () => {
      cleanupFetchMock();
      if (previousTokens !== null) {
        setTokens(previousTokens);
      }
    };
  }, [scenario, setTokens]);

  return <>{children}</>;
};

const meta = {
  title: 'Features/Friends/FriendRequestsPanel',
  component: FriendRequestsPanel,
  parameters: {
    friendRequestsScenario: 'default' satisfies Scenario,
  },
  decorators: [
    (Story, context) => (
      <FriendRequestsMockProvider scenario={(context.parameters.friendRequestsScenario as Scenario) ?? 'default'}>
        <div style={{ maxWidth: 760 }}>
          <Story />
        </div>
      </FriendRequestsMockProvider>
    ),
  ],
} satisfies Meta<typeof FriendRequestsPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const incomingSection = await canvas.findByRole('region', { name: 'Входящие заявки' });
    const outgoingSection = canvas.getByRole('region', { name: 'Исходящие заявки' });

    await expect(within(outgoingSection).getByText('Ожидает ответа')).toBeVisible();
    await expect(within(outgoingSection).queryByRole('button')).toBeNull();

    const bobRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    await userEvent.click(within(bobRow).getByRole('button', { name: 'Принять' }));

    await waitFor(() => {
      expect(within(incomingSection).queryByText('Морской_Волк')).toBeNull();
    });

    const carolRow = canvas.getByText('Капитан_Немо').closest('li') as HTMLElement;
    await userEvent.click(within(carolRow).getByRole('button', { name: 'Отклонить' }));

    await waitFor(() => {
      expect(canvas.queryByRole('region', { name: 'Входящие заявки' })).toBeNull();
    });
    await expect(canvas.getByRole('region', { name: 'Исходящие заявки' })).toBeVisible();
  },
};

export const KeyboardAcceptAndDecline: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const incomingSection = await canvas.findByRole('region', { name: 'Входящие заявки' }, { timeout: 3000 });
    await canvas.findByRole('region', { name: 'Исходящие заявки' }, { timeout: 3000 });
    const liveRegion = canvasElement.querySelector('.friend-requests__sr-only');
    expect(liveRegion).not.toBeNull();

    const bobRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    const acceptButton = within(bobRow).getByRole('button', { name: 'Принять' });
    acceptButton.focus();
    await expect(acceptButton).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    await waitFor(
      () => {
        expect(within(incomingSection).queryByText('Морской_Волк')).toBeNull();
        expect(liveRegion?.textContent).toBe('Вы приняли заявку от Морской_Волк');
      },
      { timeout: 3000 },
    );

    const carolRow = canvas.getByText('Капитан_Немо').closest('li') as HTMLElement;
    const declineButton = within(carolRow).getByRole('button', { name: 'Отклонить' });
    declineButton.focus();
    await expect(declineButton).toHaveFocus();

    await userEvent.keyboard(' ');

    await waitFor(
      () => {
        expect(canvas.queryByRole('region', { name: 'Входящие заявки' })).toBeNull();
        expect(liveRegion?.textContent).toBe('Заявка от Капитан_Немо отклонена');
      },
      { timeout: 3000 },
    );
    await expect(canvas.getByRole('region', { name: 'Исходящие заявки' })).toBeVisible();
  },
};

export const OverviewErrorWithRetry: Story = {
  parameters: {
    friendRequestsScenario: 'overview-error' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const retryButton = await canvas.findByRole('button', { name: 'Повторить' });
    await expect(canvas.getByRole('alert')).toBeVisible();

    await userEvent.click(retryButton);

    await expect(await canvas.findByRole('region', { name: 'Входящие заявки' }, { timeout: 3000 })).toBeVisible();
  },
};

export const InlineActionError: Story = {
  parameters: {
    friendRequestsScenario: 'action-error' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByRole('region', { name: 'Входящие заявки' });
    const bobRow = canvas.getByText('Морской_Волк').closest('li') as HTMLElement;
    await userEvent.click(within(bobRow).getByRole('button', { name: 'Принять' }));

    await expect(await within(bobRow).findByRole('alert')).toHaveTextContent('Вы уже друзья с этим пользователем.');
    await expect(within(bobRow).getByText('Морской_Волк')).toBeVisible();
  },
};

const BackgroundRefreshDemo: FC = () => {
  const t = useTranslation();
  const queryClient = useQueryClient();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <FriendRequestsPanel />
      <div>
        <Button
          variant="secondary"
          onClick={() => {
            void queryClient.invalidateQueries({ queryKey: ['friends'] });
          }}
        >
          {t('friends.retry')}
        </Button>
      </div>
    </div>
  );
};

export const BackgroundRefetchError: Story = {
  parameters: {
    friendRequestsScenario: 'background-error' satisfies Scenario,
  },
  render: () => <BackgroundRefreshDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByRole('region', { name: 'Входящие заявки' }, { timeout: 3000 });
    await canvas.findByRole('region', { name: 'Исходящие заявки' }, { timeout: 3000 });

    const refreshButtons = canvas.getAllByRole('button', { name: 'Повторить' });
    await userEvent.click(refreshButtons[refreshButtons.length - 1]);

    await canvas.findByRole('alert', {}, { timeout: 3000 });
    await expect(canvas.getByRole('region', { name: 'Входящие заявки' })).toBeVisible();
    await expect(canvas.getByRole('region', { name: 'Исходящие заявки' })).toBeVisible();

    const retryInAlert = within(canvas.getByRole('alert')).getByRole('button', { name: 'Повторить' });
    await userEvent.click(retryInAlert);

    await waitFor(
      () => {
        expect(canvas.queryByRole('alert')).toBeNull();
      },
      { timeout: 3000 },
    );
    await expect(canvas.getByRole('region', { name: 'Входящие заявки' })).toBeVisible();
  },
};

export const Loading: Story = {
  parameters: {
    friendRequestsScenario: 'loading' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('status')).toHaveTextContent('Загружаем друзей…');
  },
};

export const Empty: Story = {
  parameters: {
    friendRequestsScenario: 'empty' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(canvas.queryByText('Загружаем друзей…')).toBeNull();
    });
    expect(canvas.queryByText('Входящие заявки')).toBeNull();
    expect(canvas.queryByText('Исходящие заявки')).toBeNull();
  },
};

export const LongNamesMobile: Story = {
  parameters: {
    friendRequestsScenario: 'long-names' satisfies Scenario,
    viewport: { defaultViewport: 'mobile360' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('region', { name: 'Входящие заявки' });

    await expect(canvas.getByText('VeryLongDisplayNameForTestingLayout30')).toBeVisible();
    await expect(canvas.getByText('AnotherVeryLongPlayerNameForLayout30')).toBeVisible();
    expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.ownerDocument.defaultView?.innerWidth ?? 360,
    );
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  render: () => <FriendRequestsPanel />,
  parameters: {
    friendRequestsScenario: 'outgoing-light' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('region', { name: 'Исходящие заявки' })).toBeVisible();
  },
};
