import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Ship } from '@/entities/ship';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import type { BattleShipPlayerView, BattleShipStatusStats } from '../../model';

import { InfoPlayerModal } from './InfoPlayerModal';

const player: BattleShipPlayerView = {
  id: 'player-1',
  name: 'Alice',
  kills: 2,
  misses: 5,
  isPC: false,
  ships: new Map([
    [0, new Ship(4)],
    [1, new Ship(3)],
    [2, new Ship(1)],
  ]),
};

const stats: BattleShipStatusStats = {
  hits: 12,
  misses: 8,
  shots: 20,
  accuracy: 60,
};

const meta = {
  title: 'Game/InfoPlayerModal',
  component: InfoPlayerModal,
  args: {
    player,
    active: true,
    position: 'left',
    stats,
    onClose: fn(),
  },
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof InfoPlayerModal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args }) => {
    const dialog = screen.getByRole('dialog', { name: 'Статистика игрока Alice' });

    await waitFor(() => expect(dialog).toBeVisible());
    await expect(screen.getByText('Статистика игрока')).toBeVisible();
    await expect(screen.getByText('Alice')).toBeVisible();
    await expect(dialog).toHaveTextContent('Убито: 2');
    await expect(dialog).toHaveTextContent('Промахов: 5');
    await expect(dialog).toHaveTextContent('Кораблей осталось: 3');
    await expect(dialog).toHaveTextContent('Попаданий: 12');
    await expect(dialog).toHaveTextContent('Точность: 60%');

    await userEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
  },
};

export const LongName: Story = {
  args: {
    player: {
      ...player,
      name: 'ОченьДлинноеИмяПервогоИгрока',
    },
    active: false,
    position: 'right',
  },
};

export const ComputerPlayer: Story = {
  args: {
    player: {
      id: 'computer',
      name: 'computer',
      kills: 0,
      misses: 3,
      isPC: true,
      ships: new Map([
        [0, new Ship(4)],
        [1, new Ship(3)],
      ]),
    },
    active: false,
    position: 'right',
  },
};

export const WithoutAccuracy: Story = {
  args: {
    stats: {
      hits: 0,
      misses: 0,
      shots: 0,
      accuracy: null,
    },
  },
  play: async () => {
    const dialog = screen.getByRole('dialog', { name: 'Статистика игрока Alice' });

    await waitFor(() => expect(dialog).toBeVisible());
    await expect(dialog).toHaveTextContent('Попаданий: 0');
    await expect(dialog).not.toHaveTextContent('Точность');
  },
};
