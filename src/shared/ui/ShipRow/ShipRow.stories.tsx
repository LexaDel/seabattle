import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { ShipRow } from '@/shared/ui';

const meta = {
  title: 'Shared/ShipRow',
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
