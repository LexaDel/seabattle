import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { createFleetView } from '@/test/fleetTestUtils';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import type { BattleShipPlayerView } from '../../model';

import { InfoPlayerModal } from './InfoPlayerModal';

const player: BattleShipPlayerView = {
  id: 'player-1',
  name: 'Alice',
  kills: 2,
  misses: 5,
  hits: 12,
  accuracy: 60,
  isPC: false,
  fleet: createFleetView({
    ships: [
      { id: 9, size: 4, sunk: false },
      { id: 8, size: 3, sunk: false },
      { id: 0, size: 1, sunk: false },
    ],
  }),
};

const meta = {
  title: 'Game/InfoPlayerModal',
  component: InfoPlayerModal,
  args: {
    player,
    active: true,
    position: 'left',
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
    await expect(screen.getByText('Попаданий')).toBeVisible();
    await expect(screen.getByText('12')).toBeVisible();
    await expect(screen.getByText('Промахов')).toBeVisible();
    await expect(screen.getByText('На плаву: 3 из 3')).toBeVisible();
    await expect(screen.getByText('4-палубный')).toBeVisible();
    await expect(screen.getByText('Точность')).toBeVisible();
    await expect(screen.getByText('60%')).toBeVisible();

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
      hits: 7,
      accuracy: 50,
      isPC: true,
      fleet: createFleetView({
        ships: [
          { id: 9, size: 4, sunk: false },
          { id: 8, size: 3, sunk: false },
        ],
      }),
    },
    active: false,
    position: 'right',
  },
};

export const ZeroShots: Story = {
  args: {
    player: {
      ...player,
      hits: 0,
      misses: 0,
      accuracy: 0,
    },
  },
  play: async () => {
    const dialog = screen.getByRole('dialog', { name: 'Статистика игрока Alice' });

    await waitFor(() => expect(dialog).toBeVisible());
    await expect(screen.getByText('Попаданий')).toBeVisible();
    await expect(screen.getAllByText('0')).toHaveLength(2);
    await expect(screen.getByText('Точность')).toBeVisible();
    await expect(screen.getByText('0%')).toBeVisible();
  },
};
