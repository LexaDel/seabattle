import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { TurnIndicator } from '@/entities/game';

const meta = {
  title: 'Entities/Game/TurnIndicator',
  component: TurnIndicator,
  args: {
    owner: 'player',
    children: 'Ваш ход',
  },
} satisfies Meta<typeof TurnIndicator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Player: Story = {};

export const Enemy: Story = {
  args: {
    owner: 'enemy',
    children: 'Ход противника',
  },
};
