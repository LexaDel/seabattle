import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Badge } from '@/shared/ui';

const meta = {
  title: 'Shared/Badge',
  component: Badge,
  args: {
    variant: 'win',
    children: 'Победа',
  },
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Win: Story = {};

export const Loss: Story = {
  args: {
    variant: 'loss',
    children: 'Поражение',
  },
};

export const Draw: Story = {
  args: {
    variant: 'draw',
    children: 'Ничья',
  },
};

export const Tag: Story = {
  args: {
    variant: 'tag',
    children: 'Тег',
  },
};
