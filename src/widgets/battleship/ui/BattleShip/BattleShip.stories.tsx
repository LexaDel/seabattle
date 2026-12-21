import type { RowView } from '@/entities/field';
import type { Meta, StoryObj } from '@storybook/react-webpack5';

import { createFleetView } from '@/test/fleetTestUtils';
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test';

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
  ownField: createField(['hit']),
  enemyField: createField(['hit', 'hit', 'miss']),
  players: [
    {
      id: 'Alice',
      name: 'Alice',
      kills: 1,
      misses: 1,
      isPC: false,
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
  ownField: createField(),
  enemyField: createField(),
  players: [
    { id: 'Alice', name: 'Alice', kills: 0, misses: 0, isPC: false },
    { id: 'Bob', name: 'Bob', kills: 0, misses: 0, isPC: false },
  ],
};

const localInProgressView: BattleShipGameView = {
  status: 'IN_PROGRESS',
  currentTurnPlayerId: 'Alice',
  winnerId: null,
  ownField: createField(),
  enemyField: createField(),
  players: [
    { id: 'Alice', name: 'Alice', kills: 1, misses: 2, isPC: false, fleet: createFleetView() },
    { id: 'Bob', name: 'Bob', kills: 0, misses: 1, isPC: false, fleet: createFleetView() },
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

export const InProgressLocal: Story = {
  args: {
    gameView: localInProgressView,
  },
  play: async () => {
    await expect(screen.getAllByText('На плаву: 10 из 10')).toHaveLength(2);
    await expect(screen.getAllByRole('list', { name: /Корабли игрока/ })).toHaveLength(2);
  },
};

export const GameOverVictory: Story = {
  play: async ({ args }) => {
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Победа!' })).toBeVisible());
    await expect(screen.getByText('Победил Alice')).toBeVisible();
    await expect(screen.getByText('Попаданий')).toBeVisible();
    await expect(screen.getByText('67%')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'В меню' }));
    await expect(args.onBack).toHaveBeenCalledTimes(1);
  },
};

export const GameOverNoWinner: Story = {
  args: {
    gameView: localNoWinnerView,
  },
  play: async ({ args }) => {
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Игра окончена' })).toBeVisible());
    await expect(screen.getByText('Завершён без победителя')).toBeVisible();
    await expect(screen.queryByText(/Победил/)).toBeNull();

    await userEvent.keyboard('{Escape}');
    await expect(screen.getByRole('dialog')).toBeVisible();
    await expect(args.onBack).not.toHaveBeenCalled();
  },
};
