import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { fn } from 'storybook/test';

import { ProfileScreen } from './ProfileScreen';

const meta = {
  title: 'Pages/ProfileScreen',
  component: ProfileScreen,
  args: {
    onBack: fn(),
  },
  parameters: {
    auth: {
      status: 'authenticated',
    },
    queryClient: {
      queries: [
        {
          queryKey: ['profile', 'stats'],
          data: {
            wins: 12,
            losses: 8,
          },
        },
      ],
    },
  },
} satisfies Meta<typeof ProfileScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ZeroStats: Story = {
  parameters: {
    queryClient: {
      queries: [
        {
          queryKey: ['profile', 'stats'],
          data: {
            wins: 0,
            losses: 0,
          },
        },
      ],
    },
  },
};
