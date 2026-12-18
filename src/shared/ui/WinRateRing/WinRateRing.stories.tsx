import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { WinRateRing } from '@/shared/ui';

const meta = {
  title: 'Shared/WinRateRing',
  component: WinRateRing,
  args: {
    percent: 57.8,
    label: 'Винрейт',
    legend: [
      { color: 'var(--accent-cyan-fg)', label: 'Победы — 74' },
      { color: 'var(--accent-coral-fg)', label: 'Поражения — 50' },
      { color: 'var(--text-muted)', label: 'Ничьи — 4' },
    ],
  },
} satisfies Meta<typeof WinRateRing>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
