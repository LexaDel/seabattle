import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, userEvent, within } from 'storybook/test';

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
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const dialog = canvas.getByRole('dialog', { name: 'Победа!' });
    const backButton = canvas.getByRole('button', { name: 'В меню' });

    await expect(dialog).toBeVisible();
    await expect(backButton).toHaveFocus();
    await expect(canvas.queryByRole('button', { name: /Ещё раз/ })).toBeNull();
    await expect(canvasElement.textContent).not.toContain('Демо: победа');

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
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const dialog = canvas.getByRole('dialog', { name: 'Игра окончена' });

    await expect(canvas.getByText('Завершён без победителя')).toBeVisible();
    await expect(canvas.queryByText(/Победил/)).toBeNull();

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
