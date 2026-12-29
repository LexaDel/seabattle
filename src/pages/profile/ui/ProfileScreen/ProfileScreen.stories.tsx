import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { fn } from 'storybook/test';

import { ProfileScreen } from './ProfileScreen';

const FRIENDS_OVERVIEW = {
  friends: [],
  incoming: [
    {
      id: 'request-1',
      sender: { userId: 'friend-1', displayName: 'Bob' },
      receiver: { userId: 'user-1', displayName: 'Alice' },
      status: 'PENDING',
      createdAt: '2026-12-29T10:00:00.000Z',
      updatedAt: '2026-12-29T10:00:00.000Z',
      respondedAt: null,
    },
  ],
  outgoing: [],
};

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
        {
          queryKey: ['friends'],
          data: FRIENDS_OVERVIEW,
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
        {
          queryKey: ['friends'],
          data: { friends: [], incoming: [], outgoing: [] },
        },
      ],
    },
  },
};
