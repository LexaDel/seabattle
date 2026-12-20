import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { listOfShip, ShipRow } from '@/entities/ship';

const counts = new Map<number, number>();
for (const ship of listOfShip) {
  counts.set(ship.size, (counts.get(ship.size) ?? 0) + 1);
}

const shipCountsBySize = Array.from(counts.entries())
  .map(([size, count]): { size: number; count: number } => ({ size, count }))
  .toSorted((a, b) => b.size - a.size);

const shipNames: Record<number, string> = {
  1: 'Однопалубный',
  2: 'Двухпалубный',
  3: 'Трёхпалубный',
  4: 'Линкор',
};

const meta = {
  title: 'Entities/Ship/ShipRow',
  component: ShipRow,
  args: {
    name: 'Линкор',
    size: 4,
    count: 1,
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ShipRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Placed: Story = {
  args: {
    placed: true,
    count: '✓',
  },
};

export const StandardFleet: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 8, width: 320 }}>
      {shipCountsBySize.map(({ size, count }) => (
        <ShipRow key={size} name={shipNames[size] ?? `${size}-палубный`} size={size} count={count} />
      ))}
    </div>
  ),
};
