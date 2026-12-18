import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { StatusBar, StatusBarStat } from '@/entities/game';

const meta = {
  title: 'Entities/Game/StatusBar',
  component: StatusBar,
} satisfies Meta<typeof StatusBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    hint: 'Кликните по полю врага, чтобы выстрелить',
    children: null,
  },
  render: (args) => (
    <StatusBar {...args}>
      <StatusBarStat label="Ходов" value={12} />
      <StatusBarStat label="Попаданий" value={5} />
      <StatusBarStat label="Точность" value="44%" />
    </StatusBar>
  ),
};
