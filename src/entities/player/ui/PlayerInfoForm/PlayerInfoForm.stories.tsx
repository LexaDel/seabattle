import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { createFleetView, STANDARD_FLEET_SHIPS } from '@/test/fleetTestUtils';
import { expect, screen } from 'storybook/test';

import { PlayerInfoForm } from './PlayerInfoForm';

const someSunkShips = STANDARD_FLEET_SHIPS.map((ship) => ({
  ...ship,
  sunk: [9, 7, 3, 2, 1, 0].includes(ship.id),
}));

const meta = {
  title: 'Entities/Player/PlayerInfoForm',
  component: PlayerInfoForm,
  args: {
    active: true,
    position: 'left',
    player: {
      name: 'Alice',
      kills: 2,
      misses: 5,
      isPC: false,
      fleet: createFleetView(),
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlayerInfoForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const FullFleet: Story = {
  play: async () => {
    await expect(screen.getByText('Корабли')).toBeVisible();
    await expect(screen.getByText('На плаву: 10 из 10')).toBeVisible();
    await expect(screen.getAllByRole('listitem')).toHaveLength(4);
  },
};

export const SomeSunkFleet: Story = {
  args: {
    player: {
      name: 'Alice',
      kills: 2,
      misses: 5,
      isPC: false,
      fleet: createFleetView({ ships: someSunkShips }),
    },
  },
  play: async () => {
    await expect(screen.getByText('На плаву: 4 из 10')).toBeVisible();
    await expect(screen.getAllByRole('listitem')).toHaveLength(4);
  },
};

export const EnemyHiddenFleet: Story = {
  args: {
    position: 'right',
    player: {
      name: 'Bob',
      kills: 0,
      misses: 3,
      isPC: false,
      fleet: createFleetView({
        total: 10,
        remaining: 8,
        ships: [
          { id: 8, size: 3, sunk: true },
          { id: 4, size: 2, sunk: true },
        ],
      }),
    },
  },
  play: async () => {
    await expect(screen.getByText('На плаву: 8 из 10')).toBeVisible();
    await expect(screen.getByText('Корабли соперника')).toBeVisible();
    await expect(screen.getByText('8 ×')).toBeVisible();
  },
};

export const Computer: Story = {
  args: {
    active: false,
    position: 'right',
    player: {
      name: 'computer',
      kills: 1,
      misses: 4,
      isPC: true,
      fleet: createFleetView(),
    },
  },
};
