import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { StatusBar } from '@/entities/game';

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
      <span>Попаданий: 5</span>
      <span>Промахов: 7</span>
      <span>Точность: 42%</span>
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
      <span>Попаданий: 0</span>
      <span>Промахов: 0</span>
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
      <span>Попаданий: 5</span>
      <span>Промахов: 7</span>
      <span>Точность: 42%</span>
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
      <span>Попаданий по палубам: 123456</span>
      <span>Промахов за текущий матч: 987654</span>
      <span>Точность текущего матча: 100%</span>
    </StatusBar>
  ),
};
