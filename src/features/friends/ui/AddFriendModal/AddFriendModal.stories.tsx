import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { fn } from 'storybook/test';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { AddFriendModal } from './AddFriendModal';

type Scenario = 'sent' | 'already-sent' | 'mutual' | 'not-found' | 'already-friends' | 'network' | 'loading';

const STORY_TOKENS = { accessToken: 'story-access', refreshToken: 'story-refresh' };

const EXISTING_REQUEST = {
  id: 'req-bob',
  sender: { userId: 'user-1', displayName: 'Alice' },
  receiver: { userId: 'user-bob', displayName: 'Bob' },
  status: 'PENDING',
  createdAt: '2026-12-28T10:00:00.000Z',
  updatedAt: '2026-12-28T10:00:00.000Z',
  respondedAt: null,
};

const buildRequest = (displayName: string, status: 'PENDING' | 'ACCEPTED') => ({
  ...EXISTING_REQUEST,
  id: status === 'PENDING' ? `req-${displayName.toLowerCase()}` : 'req-mutual',
  receiver: { userId: 'user-target', displayName },
  status,
});

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const FriendApiMockProvider: FC<{ scenario: Scenario; children: ReactNode }> = ({ scenario, children }) => {
  const { setTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);

    const cleanupFetchMock = installStoryFetchMock(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/friends/requests') && (init?.method ?? 'GET').toUpperCase() === 'POST') {
        if (scenario === 'loading') {
          return new Promise<Response>(() => {});
        }

        await new Promise((resolve) => setTimeout(resolve, 150));
        const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as { displayName?: string };
        const name = body.displayName ?? 'Bob';

        switch (scenario) {
          case 'not-found':
            return jsonResponse(404, {
              success: false,
              status: 404,
              code: 'USER_NOT_FOUND',
              message: 'User not found',
            });
          case 'already-friends':
            return jsonResponse(409, {
              success: false,
              status: 409,
              code: 'ALREADY_FRIENDS',
              message: 'Already friends',
            });
          case 'network':
            throw new TypeError('Failed to fetch');
          case 'mutual':
            return jsonResponse(200, { success: true, data: { request: buildRequest(name, 'ACCEPTED') } });
          case 'already-sent':
            return jsonResponse(200, { success: true, data: { request: buildRequest(name, 'PENDING') } });
          default:
            return jsonResponse(201, { success: true, data: { request: buildRequest(name, 'PENDING') } });
        }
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
  title: 'Features/Friends/AddFriendModal',
  component: AddFriendModal,
  args: {
    onClose: fn(),
  },
  parameters: {
    layout: 'fullscreen',
    addFriendScenario: 'sent' satisfies Scenario,
  },
  decorators: [
    (Story, context) => (
      <FriendApiMockProvider scenario={(context.parameters.addFriendScenario as Scenario) ?? 'sent'}>
        <Story />
      </FriendApiMockProvider>
    ),
  ],
} satisfies Meta<typeof AddFriendModal>;

export default meta;

type Story = StoryObj<typeof meta>;

const getBodyCanvas = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    await expect(canvas.getByRole('dialog', { name: 'Добавить друга' })).toBeVisible();
    await waitFor(() => expect(input).toHaveFocus());

    await userEvent.type(input, '  Bob  ');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('status')).toHaveTextContent('Заявка отправлена пользователю Bob');
    await expect(input).toHaveValue('');
  },
};

export const AlreadySent: Story = {
  parameters: {
    addFriendScenario: 'already-sent' satisfies Scenario,
    queryClient: {
      queries: [
        {
          queryKey: ['friends'],
          data: { friends: [], incoming: [], outgoing: [EXISTING_REQUEST] },
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);

    await userEvent.type(canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' }), 'Bob');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('status')).toHaveTextContent('Заявка уже отправлена');
  },
};

export const MutualFriends: Story = {
  parameters: {
    addFriendScenario: 'mutual' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);

    await userEvent.type(canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' }), 'Bob');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('status')).toHaveTextContent('Вы теперь друзья с Bob');
  },
};

export const UserNotFound: Story = {
  parameters: {
    addFriendScenario: 'not-found' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    await userEvent.type(input, 'Ghost');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Пользователь с таким именем не найден.');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toBeEnabled();
    await expect(input).toHaveFocus();
  },
};

export const AlreadyFriendsError: Story = {
  parameters: {
    addFriendScenario: 'already-friends' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);

    await userEvent.type(canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' }), 'Bob');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Вы уже друзья с этим пользователем.');
    await expect(canvas.getByRole('dialog', { name: 'Добавить друга' })).toBeVisible();
  },
};

export const NetworkError: Story = {
  parameters: {
    addFriendScenario: 'network' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);

    await userEvent.type(canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' }), 'Bob');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу');
  },
};

export const Loading: Story = {
  parameters: {
    addFriendScenario: 'loading' satisfies Scenario,
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    await userEvent.type(input, 'Bob');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    const submit = await canvas.findByRole('button', { name: 'Отправляем…' });
    await expect(submit).toHaveAttribute('aria-disabled', 'true');
    await expect(input).toHaveAttribute('readonly');
  },
};

export const KeyboardNavigation: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = getBodyCanvas(canvasElement);
    const dialog = canvas.getByRole('dialog', { name: 'Добавить друга' });
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    await expect(dialog).toBeVisible();
    await waitFor(() => expect(input).toHaveFocus());

    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    for (let index = 0; index < 5; index += 1) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    for (let index = 0; index < 3; index += 1) {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalled();
  },
};

export const KeyboardSubmit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    await waitFor(() => expect(input).toHaveFocus());

    await userEvent.keyboard('  Kate  ');
    await userEvent.keyboard('{Enter}');

    await expect(await canvas.findByRole('status')).toHaveTextContent('Заявка отправлена пользователю Kate');
    await expect(input).toHaveValue('');
  },
};

export const LongNameMobile: Story = {
  parameters: {
    viewport: { defaultViewport: 'mobile320' },
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);
    const longName = 'VeryLongPlayerName123456789012';
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    await userEvent.type(input, longName);
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('status')).toHaveTextContent(`Заявка отправлена пользователю ${longName}`);
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.ownerDocument.defaultView?.innerWidth ?? 320,
    );
  },
};

export const ValidationError: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = getBodyCanvas(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });

    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('alert')).toHaveTextContent('Введите имя игрока от 1 до 30 символов.');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toBeEnabled();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const LongNameDesktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });
    const longName = 'VeryLongPlayerName123456789012';

    await userEvent.type(input, longName);
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить заявку' }));

    await expect(await canvas.findByRole('status')).toHaveTextContent(`Заявка отправлена пользователю ${longName}`);
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  play: async ({ canvasElement }) => {
    const canvas = getBodyCanvas(canvasElement);

    await expect(canvas.getByRole('dialog', { name: 'Добавить друга' })).toBeVisible();
    const input = canvas.getByRole('textbox', { name: 'Имя игрока (displayName)' });
    await waitFor(() => expect(input).toHaveFocus());
  },
};
