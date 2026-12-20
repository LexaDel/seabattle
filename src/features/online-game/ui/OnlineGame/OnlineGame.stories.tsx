import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { createPlayerGameView } from '@/test/onlineLobbyTestUtils';
import { expect, fn, userEvent, within } from 'storybook/test';

import { OnlineGame } from './OnlineGame';

const meta = {
  title: 'Pages/OnlineGame',
  component: OnlineGame,
  args: {
    view: createPlayerGameView(),
    currentUserId: 'user-1',
    onShot: fn(),
    onBack: fn(),
  },
  parameters: {
    auth: {
      status: 'authenticated',
    },
  },
} satisfies Meta<typeof OnlineGame>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Victory: Story = {
  args: {
    view: createPlayerGameView({
      game: { status: 'FINISHED', currentTurnUserId: null, winnerId: 'user-1' },
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('dialog', { name: 'Победа!' })).toBeVisible();
    await expect(canvas.getByText('Победил Alice')).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: 'В меню' }));
    await expect(args.onBack).toHaveBeenCalledTimes(1);
  },
};

export const Defeat: Story = {
  args: {
    view: createPlayerGameView({
      game: { status: 'FINISHED', currentTurnUserId: null, winnerId: 'user-2' },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('dialog', { name: 'Поражение' })).toBeVisible();
    await expect(canvas.getByText('Победил Bob')).toBeVisible();
  },
};

export const Surrendered: Story = {
  args: {
    view: createPlayerGameView({
      game: { status: 'FORFEITED', currentTurnUserId: null, winnerId: 'user-2' },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('dialog', { name: 'Поражение' })).toBeVisible();
    await expect(canvas.getByText('Победил Bob')).toBeVisible();
  },
};

export const ClosedWithoutWinner: Story = {
  args: {
    view: createPlayerGameView({
      game: { status: 'FINISHED', currentTurnUserId: null, winnerId: null },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('dialog', { name: 'Игра окончена' })).toBeVisible();
    await expect(canvas.getByText('Завершён без победителя')).toBeVisible();
  },
};
