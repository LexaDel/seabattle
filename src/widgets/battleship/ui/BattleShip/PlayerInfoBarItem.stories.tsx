import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, screen, userEvent } from 'storybook/test';

import { PlayerInfoBarItem, type PlayerInfoBarPlayer } from './PlayerInfoBarItem';

const alice: PlayerInfoBarPlayer = { id: 'player-1', name: 'Alice' };

const meta = {
  title: 'Game/PlayerInfoBarItem',
  component: PlayerInfoBarItem,
  args: {
    player: alice,
    active: true,
    turnOwner: 'player',
    onInfoClick: fn(),
  },
  parameters: {
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 280, width: '100%' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlayerInfoBarItem>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Active: Story = {
  play: async ({ args }) => {
    await expect(screen.getByText('Alice')).toBeVisible();
    await expect(screen.getByText('ходит')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Статистика игрока Alice' }));
    await expect(args.onInfoClick).toHaveBeenCalledTimes(1);
  },
};

export const Inactive: Story = {
  args: {
    player: { id: 'player-2', name: 'Bob' },
    active: false,
  },
};

export const LongName: Story = {
  args: {
    player: { id: 'player-3', name: 'ОченьДлинноеИмяТретьегоИгрока' },
  },
};

export const ComputerTurn: Story = {
  args: {
    player: { id: 'computer', name: 'computer' },
    turnOwner: 'enemy',
  },
};
