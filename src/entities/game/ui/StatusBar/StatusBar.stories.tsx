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
      <StatusBarStat label="Попаданий" value={5} />
      <StatusBarStat label="Промахов" value={7} />
      <StatusBarStat label="Точность" value="42%" />
    </StatusBar>
  ),
};

export const RealStats: Story = {
  args: {
    hint: 'Кликните по полю врага, чтобы выстрелить',
    children: null,
  },
  render: (args) => (
    <StatusBar {...args}>
      <StatusBarStat label="Попаданий" value={0} />
      <StatusBarStat label="Промахов" value={0} />
    </StatusBar>
  ),
};

export const WithoutHint: Story = {
  args: {
    hint: undefined,
    children: null,
  },
  render: (args) => (
    <StatusBar {...args}>
      <StatusBarStat label="Попаданий" value={5} />
      <StatusBarStat label="Промахов" value={7} />
      <StatusBarStat label="Точность" value="42%" />
    </StatusBar>
  ),
};

export const LongValues: Story = {
  args: {
    hint: 'Кликните по полю врага, чтобы выстрелить. Точность считается только по текущему матчу.',
    children: null,
  },
  render: (args) => (
    <StatusBar {...args}>
      <StatusBarStat label="Попаданий по палубам" value={123456} />
      <StatusBarStat label="Промахов за текущий матч" value={987654} />
      <StatusBarStat label="Точность текущего матча" value="100%" />
    </StatusBar>
  ),
};
