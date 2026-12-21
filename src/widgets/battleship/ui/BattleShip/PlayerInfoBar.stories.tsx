import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, screen, userEvent } from 'storybook/test';

import { PlayerInfoBar } from './PlayerInfoBar';

const players = [
  { id: 'player-1', name: 'Alice' },
  { id: 'player-2', name: 'Bob' },
];

const meta = {
  title: 'Game/PlayerInfoBar',
  component: PlayerInfoBar,
  args: {
    players,
    activePlayerId: 'player-1',
    turnOwner: 'player',
    onInfoClick: fn(),
  },
  parameters: {
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <>
        <style>{'.player-info-bar-story .battle-players-bar { display: flex; }'}</style>
        <div className="player-info-bar-story" style={{ maxWidth: 360, width: '100%' }}>
          <Story />
        </div>
      </>
    ),
  ],
} satisfies Meta<typeof PlayerInfoBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args }) => {
    const aliceButton = screen.getByRole('button', { name: 'Статистика игрока Alice' });
    const bobButton = screen.getByRole('button', { name: 'Статистика игрока Bob' });

    await expect(aliceButton).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(bobButton).toHaveAttribute('aria-haspopup', 'dialog');

    await userEvent.click(aliceButton);
    await userEvent.click(bobButton);
    await expect(args.onInfoClick).toHaveBeenNthCalledWith(1, 'player-1');
    await expect(args.onInfoClick).toHaveBeenNthCalledWith(2, 'player-2');
  },
};

export const LongNames: Story = {
  args: {
    players: [
      { id: 'player-1', name: 'ОченьДлинноеИмяПервогоИгрока' },
      { id: 'player-2', name: 'ОченьДлинноеИмяВторогоИгрока' },
    ],
    activePlayerId: 'player-2',
    turnOwner: 'enemy',
  },
};

export const ComputerTurn: Story = {
  args: {
    players: [
      { id: 'player-1', name: 'Alice' },
      { id: 'computer', name: 'computer' },
    ],
    activePlayerId: 'computer',
    turnOwner: 'enemy',
  },
};
