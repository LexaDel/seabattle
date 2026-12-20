import type { RowView } from '@/entities/field';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { expect, fn, userEvent, within } from 'storybook/test';

import type { BattleShipGameView } from '../../model';

import { BattleShip } from './BattleShip';

const createField = (states: string[] = []): RowView[] => {
  const field: RowView[] = Array.from({ length: 10 }, (_row, x) => ({
    x,
    cells: Array.from({ length: 10 }, (_cell, y) => ({
      x,
      y,
      state: 'empty',
      ship: -1,
      highlight: false,
    })),
  }));

  states.forEach((state, index) => {
    const x = Math.floor(index / 10);
    const y = index % 10;
    field[x].cells[y] = { ...field[x].cells[y], state };
  });

  return field;
};

const localVictoryView: BattleShipGameView = {
  status: 'FINISHED',
  currentTurnPlayerId: null,
  winnerId: 'Alice',
  field: [],
  players: [
    {
      id: 'Alice',
      name: 'Alice',
      kills: 1,
      misses: 1,
      isPC: false,
      field: createField(['hit', 'hit', 'miss']),
    },
    {
      id: 'computer',
      name: 'computer',
      kills: 0,
      misses: 3,
      isPC: true,
    },
  ],
};

const localNoWinnerView: BattleShipGameView = {
  status: 'FINISHED',
  currentTurnPlayerId: null,
  winnerId: null,
  field: [],
  players: [
    { id: 'Alice', name: 'Alice', kills: 0, misses: 0, isPC: false },
    { id: 'Bob', name: 'Bob', kills: 0, misses: 0, isPC: false },
  ],
};

const meta = {
  title: 'Game/BattleShip',
  component: BattleShip,
  args: {
    gameView: localVictoryView,
    onBack: fn(),
  },
} satisfies Meta<typeof BattleShip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const GameOverVictory: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('dialog', { name: 'Победа!' })).toBeVisible();
    await expect(canvas.getByText('Победил Alice')).toBeVisible();
    await expect(canvas.getByText('Попаданий')).toBeVisible();
    await expect(canvas.getByText('67%')).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: 'В меню' }));
    await expect(args.onBack).toHaveBeenCalledTimes(1);
  },
};

export const GameOverNoWinner: Story = {
  args: {
    gameView: localNoWinnerView,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole('dialog', { name: 'Игра окончена' })).toBeVisible();
    await expect(canvas.getByText('Завершён без победителя')).toBeVisible();
    await expect(canvas.queryByText(/Победил/)).toBeNull();

    await userEvent.keyboard('{Escape}');
    await expect(canvas.getByRole('dialog')).toBeVisible();
    await expect(args.onBack).not.toHaveBeenCalled();
  },
};
