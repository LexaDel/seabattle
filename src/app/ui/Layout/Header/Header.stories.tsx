import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { Header } from './Header';

const meta = {
  title: 'App/Layout/Header',
  component: Header,
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof Header>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Guest: Story = {
  parameters: {
    auth: { status: 'guest' },
  },
};

export const Authenticated: Story = {
  parameters: {
    auth: {
      status: 'authenticated',
      user: {
        id: 'user-1',
        email: 'player@example.com',
        displayName: 'Player One',
      },
    },
  },
};

export const ServerUnavailable: Story = {
  parameters: {
    auth: { status: 'guest' },
    queryClient: {
      queries: [
        {
          queryKey: ['health'],
          state: 'error',
        },
      ],
    },
  },
};

export const Mobile: Story = {
  parameters: {
    auth: { status: 'guest' },
    viewport: { defaultViewport: 'mobile360' },
  },
};
