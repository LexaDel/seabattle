import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { ProgressBar } from '@/shared/ui';

const meta = {
  title: 'Shared/ProgressBar',
  component: ProgressBar,
  args: {
    value: 72,
    label: 'Точность',
  },
} satisfies Meta<typeof ProgressBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Colors: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 12, width: 320 }}>
      <ProgressBar value={72} label="Cyan" color="cyan" />
      <ProgressBar value={58} label="Blue" color="blue" />
      <ProgressBar value={91} label="Amber" color="amber" />
      <ProgressBar value={40} label="Coral" color="coral" />
    </div>
  ),
};
