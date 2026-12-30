import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { AUTH_USER_FIXTURE } from '@/test/fixtures';
import { MainNav } from '@/widgets/navigation';
import { expect, within } from 'storybook/test';

const meta = {
  title: 'Widgets/Navigation/MainNav',
  component: MainNav,
  args: {
    variant: 'desktop',
  },
  parameters: {
    auth: { user: AUTH_USER_FIXTURE, status: 'authenticated' },
  },
} satisfies Meta<typeof MainNav>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const Mobile: Story = {
  args: {
    variant: 'mobile',
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
};

export const Guest: Story = {
  parameters: {
    auth: { user: null, status: 'guest' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('link', { name: 'Играть' })).toBeInTheDocument();
    await expect(canvas.queryByRole('link', { name: 'История' })).not.toBeInTheDocument();
    await expect(canvas.queryByRole('link', { name: 'Рейтинг' })).not.toBeInTheDocument();
  },
};
