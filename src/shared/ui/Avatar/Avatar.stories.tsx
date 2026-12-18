import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Avatar } from '@/shared/ui';

const meta = {
  title: 'Shared/Avatar',
  component: Avatar,
  args: {
    children: 'АК',
  },
} satisfies Meta<typeof Avatar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {};

export const Small: Story = {
  args: {
    size: 'sm',
  },
};

export const Large: Story = {
  args: {
    size: 'lg',
  },
};
