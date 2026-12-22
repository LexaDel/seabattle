import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, userEvent, within } from 'storybook/test';

import { HomeScreen } from './HomeScreen';

const meta = {
  title: 'Pages/HomeScreen',
  component: HomeScreen,
  args: {
    user: null,
    restoreError: null,
    onModeSelect: fn(),
    onResendVerification: fn(async () => undefined),
    onRetryRestore: fn(async () => undefined),
  },
} satisfies Meta<typeof HomeScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Guest: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const computerButton = canvas.getByRole('button', { name: /Против компьютера/ });

    await userEvent.click(computerButton);
    await expect(args.onModeSelect).toHaveBeenCalled();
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
