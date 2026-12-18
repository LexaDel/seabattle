import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { StatCard } from '@/entities/player';

const meta = {
  title: 'Entities/Player/StatCard',
  component: StatCard,
  args: {
    label: 'Всего матчей',
    value: '128',
  },
} satisfies Meta<typeof StatCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDelta: Story = {
  args: {
    label: 'Побед',
    value: '74',
    delta: '+12 за месяц',
  },
};
