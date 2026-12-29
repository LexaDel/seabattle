import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { FC, ReactNode } from 'react';

import { getAuthTokens, useAuthTokens } from '@/features/auth';
import { installStoryFetchMock } from '@/test/storyFetchMock';
import { useLayoutEffect } from 'react';
import { fn, userEvent, waitFor, within } from 'storybook/test';
import { expect } from 'storybook/test';

import { RemoveFriendModal } from './RemoveFriendModal';

type Scenario = 'success' | 'pending' | 'error';

const STORY_TOKENS = { accessToken: 'story-access', refreshToken: 'story-refresh' };

const RemoveFetchMockProvider: FC<{ scenario: Scenario; children: ReactNode }> = ({ scenario, children }) => {
  const { setTokens } = useAuthTokens();

  useLayoutEffect(() => {
    const previousTokens = getAuthTokens();
    setTokens(STORY_TOKENS);

    const cleanupFetchMock = installStoryFetchMock(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.includes('/friends/') && method === 'DELETE') {
        if (scenario === 'pending') {
          return new Promise<Response>(() => {});
        }
        if (scenario === 'error') {
          throw new TypeError('Failed to fetch');
        }
        await new Promise((resolve) => setTimeout(resolve, 120));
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
  }, [scenario, setTokens]);

  return <>{children}</>;
};

const meta = {
  title: 'Features/Friends/RemoveFriendModal',
  component: RemoveFriendModal,
  args: {
    friend: { userId: 'friend-1', displayName: 'Морской_Волк', online: true },
    onClose: fn(),
    onRemoved: fn(),
  },
  parameters: {
    layout: 'fullscreen',
    removeScenario: 'success' satisfies Scenario,
  },
  decorators: [
    (Story, context) => (
      <RemoveFetchMockProvider scenario={(context.parameters.removeScenario as Scenario) ?? 'success'}>
        <Story />
      </RemoveFetchMockProvider>
    ),
  ],
} satisfies Meta<typeof RemoveFriendModal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);

    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    await expect(dialog.querySelector('strong')).toHaveTextContent('Морской_Волк');
    const cancel = body.getByRole('button', { name: 'Отмена' });
    await waitFor(() => expect(cancel).toHaveFocus());

    await userEvent.click(body.getByRole('button', { name: 'Удалить' }));

    await waitFor(() => {
      expect(args.onRemoved).toHaveBeenCalledTimes(1);
      expect(args.onClose).toHaveBeenCalledTimes(1);
    });
  },
};

export const Pending: Story = {
  parameters: {
    removeScenario: 'pending' satisfies Scenario,
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);

    await body.findByRole('dialog', { name: 'Удалить друга?' });
    await userEvent.click(body.getByRole('button', { name: 'Удалить' }));

    const confirm = await body.findByRole('button', { name: 'Удаляем…' });
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');

    await userEvent.keyboard('{Escape}');
    await expect(body.getByRole('dialog', { name: 'Удалить друга?' })).toBeVisible();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const ErrorWithoutFalseClose: Story = {
  parameters: {
    removeScenario: 'error' satisfies Scenario,
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);

    await body.findByRole('dialog', { name: 'Удалить друга?' });
    await userEvent.click(body.getByRole('button', { name: 'Удалить' }));

    await expect(await body.findByRole('alert')).toHaveTextContent('Не удалось подключиться к серверу');
    await expect(body.getByRole('dialog', { name: 'Удалить друга?' })).toBeVisible();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const KeyboardSafeCancel: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);

    await body.findByRole('dialog', { name: 'Удалить друга?' });
    const cancel = body.getByRole('button', { name: 'Отмена' });
    await waitFor(() => expect(cancel).toHaveFocus());

    await userEvent.keyboard('{Enter}');

    await expect(args.onClose).toHaveBeenCalledTimes(1);
    await expect(args.onRemoved).not.toHaveBeenCalled();
  },
};

export const KeyboardConfirm: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);

    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    const cancel = body.getByRole('button', { name: 'Отмена' });
    await waitFor(() => expect(cancel).toHaveFocus());

    for (let index = 0; index < 5; index += 1) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    cancel.focus();
    await userEvent.tab();
    const confirm = body.getByRole('button', { name: 'Удалить' });
    await expect(confirm).toHaveFocus();

    await userEvent.keyboard('{Enter}');

    await waitFor(() => {
      expect(args.onRemoved).toHaveBeenCalledTimes(1);
      expect(args.onClose).toHaveBeenCalledTimes(1);
    });
  },
};

export const LongName: Story = {
  args: {
    friend: { userId: 'friend-long', displayName: 'VeryLongPlayerDisplayName12345', online: true },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    const strong = dialog.querySelector('strong');

    await expect(strong).toHaveTextContent('VeryLongPlayerDisplayName12345');
    expect(getComputedStyle(strong as HTMLElement).fontWeight).toBe('700');
    expect(dialog.getBoundingClientRect().width).toBeLessThanOrEqual(
      canvasElement.ownerDocument.defaultView?.innerWidth ?? 1280,
    );
  },
};

export const Mobile: Story = {
  args: {
    friend: { userId: 'friend-mobile-long', displayName: 'AnotherLongPlayerName123456789', online: false },
  },
  globals: { viewport: 'mobile360' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    const cancel = body.getByRole('button', { name: 'Отмена' });

    await expect(dialog).toBeVisible();
    await waitFor(() => expect(cancel).toHaveFocus());
    await expect(body.getByRole('button', { name: 'Удалить' })).toBeEnabled();
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);

    const dialog = await body.findByRole('dialog', { name: 'Удалить друга?' });
    await expect(dialog.querySelector('strong')).toHaveTextContent('Морской_Волк');
    const cancel = body.getByRole('button', { name: 'Отмена' });
    await waitFor(() => expect(cancel).toHaveFocus());

    await userEvent.click(body.getByRole('button', { name: 'Удалить' }));

    await waitFor(() => {
      expect(args.onRemoved).toHaveBeenCalledTimes(1);
      expect(args.onClose).toHaveBeenCalledTimes(1);
    });
  },
};
