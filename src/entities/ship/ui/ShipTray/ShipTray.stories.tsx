import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { createFleetView, STANDARD_FLEET_SHIPS } from '@/test/fleetTestUtils';
import { expect, screen } from 'storybook/test';

import { ShipTray } from './ShipTray';

const someSunkShips = STANDARD_FLEET_SHIPS.map((ship) => ({
  ...ship,
  sunk: [9, 4, 3, 1].includes(ship.id),
}));

const allSunkShips = STANDARD_FLEET_SHIPS.map((ship) => ({
  ...ship,
  sunk: true,
}));

const meta = {
  title: 'Entities/Ship/ShipTray',
  component: ShipTray,
  decorators: [
    (Story) => (
      <div style={{ width: 240 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ShipTray>;

export default meta;

type Story = StoryObj<typeof meta>;

export const FullFleet: Story = {
  args: {
    fleet: createFleetView(),
  },
  play: async () => {
    await expect(screen.getByText('На плаву: 10 из 10')).toBeVisible();
    await expect(screen.getAllByRole('listitem')).toHaveLength(4);
    await expect(screen.getAllByText('На плаву')).toHaveLength(4);
  },
};

export const SomeSunk: Story = {
  args: {
    fleet: createFleetView({ ships: someSunkShips }),
  },
  play: async () => {
    await expect(screen.getByText('На плаву: 6 из 10')).toBeVisible();
    await expect(screen.getAllByRole('listitem')).toHaveLength(4);
    await expect(screen.getAllByText(/потоплен/i)).toHaveLength(3);
  },
};

export const AllSunk: Story = {
  args: {
    fleet: createFleetView({ ships: allSunkShips }),
  },
  play: async () => {
    await expect(screen.getByText('На плаву: 0 из 10')).toBeVisible();
    await expect(screen.getAllByRole('listitem')).toHaveLength(4);
    await expect(screen.getAllByText('Потоплен')).toHaveLength(4);
  },
};

export const EnemyHidden: Story = {
  args: {
    fleet: createFleetView({
      total: 10,
      remaining: 7,
      ships: [
        { id: 8, size: 3, sunk: true },
        { id: 4, size: 2, sunk: true },
        { id: 1, size: 1, sunk: true },
      ],
    }),
  },
  play: async () => {
    await expect(screen.getByText('На плаву: 7 из 10')).toBeVisible();
    await expect(screen.getAllByRole('listitem')).toHaveLength(4);
    await expect(screen.getByText('Корабли соперника')).toBeVisible();
    await expect(screen.getByText('7 ×')).toBeVisible();
  },
};

export const EmptyFleet: Story = {
  args: {
    fleet: createFleetView({ ships: [] }),
  },
  play: async () => {
    await expect(screen.getByText('Кораблей нет')).toBeVisible();
  },
};
