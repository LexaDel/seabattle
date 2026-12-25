import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, within } from 'storybook/test';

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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Морской бой - на главную' })).toBeInTheDocument();
    await expect(canvas.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Войти' })).toBeInTheDocument();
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Player One' })).toBeInTheDocument();
  },
};

export const Light: Story = {
  globals: {
    theme: 'light',
  },
  parameters: {
    auth: { status: 'guest' },
  },
};

export const Mobile: Story = {
  parameters: {
    auth: { status: 'guest' },
    viewport: { defaultViewport: 'mobile360' },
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
