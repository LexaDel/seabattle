import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, userEvent, within } from 'storybook/test';

import { HomeScreen } from './HomeScreen';

const meta = {
  title: 'Pages/HomeScreen',
  component: HomeScreen,
  args: {
    user: null,
    restoreError: null,
    onLocalGame: fn(),
    onResendVerification: fn(async () => undefined),
    onRetryRestore: fn(async () => undefined),
    onOnlineGame: fn(),
  },
} satisfies Meta<typeof HomeScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Guest: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const localButton = canvas.getByRole('button', { name: /Локальная игра/ });

    await userEvent.click(localButton);
    await expect(args.onLocalGame).toHaveBeenCalled();
  },
};

export const Authorized: Story = {
  args: {
    user: {
      displayName: 'Командир',
      emailVerified: true,
    },
  },
};

export const EmailNotVerified: Story = {
  args: {
    user: {
      displayName: 'Командир',
      emailVerified: false,
    },
  },
};

export const RestoreError: Story = {
  args: {
    restoreError: 'Не удалось восстановить сессию.',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: 'Повторить' }));
    await expect(args.onRetryRestore).toHaveBeenCalled();
  },
};
