import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

import { GameOver } from './GameOver';

const meta = {
  title: 'Game/GameOver',
  component: GameOver,
  args: {
    outcome: 'win',
    winner: 'Alice',
    hasWinner: true,
    stats: [
      { label: 'Попаданий', value: 12 },
      { label: 'Промахов', value: 8 },
      { label: 'Точность', value: '60%' },
      { label: 'Потоплено', value: 10 },
    ],
    onBack: fn(),
  },
} satisfies Meta<typeof GameOver>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Victory: Story = {
  play: async ({ args }) => {
    const dialog = screen.getByRole('dialog', { name: 'Победа!' });
    const backButton = screen.getByRole('button', { name: 'В меню' });

    await waitFor(() => expect(dialog).toBeVisible());
    await expect(backButton).toHaveFocus();
    await expect(screen.queryByRole('button', { name: /Ещё раз/ })).toBeNull();
    await expect(screen.queryByText(/Демо: победа/)).toBeNull();

    await userEvent.click(backButton);
    await expect(args.onBack).toHaveBeenCalledTimes(1);
  },
};

export const Defeat: Story = {
  args: {
    outcome: 'loss',
    winner: 'Bob',
  },
};

export const ClosedWithoutWinner: Story = {
  args: {
    outcome: 'neutral',
    winner: undefined,
    hasWinner: false,
    stats: [],
  },
  play: async ({ args }) => {
    const dialog = screen.getByRole('dialog', { name: 'Игра окончена' });

    await waitFor(() => expect(dialog).toBeVisible());
    await expect(screen.getByText('Завершён без победителя')).toBeVisible();
    await expect(screen.queryByText(/Победил/)).toBeNull();

    await userEvent.keyboard('{Escape}');
    await expect(dialog).toBeVisible();
    expect(args.onBack).not.toHaveBeenCalled();
  },
};

export const LongWinnerName: Story = {
  args: {
    outcome: 'win',
    winner: 'Капитан дальнего плавания Александр Константинопольский',
  },
};
