import type { BattleShipGameView } from '@/widgets/battleship';

import { STEP_TIME } from '@seabattle/game-core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocalBattleGame } from './LocalBattleGame';

vi.mock('@/widgets/battleship', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/widgets/battleship')>();

  return {
    ...actual,
    BattleShip: ({ gameView, onShot }: { gameView: BattleShipGameView; onShot?: (x: number, y: number) => void }) => (
      <div>
        <div data-testid="current-turn">{gameView.currentTurnPlayerId}</div>
        <button type="button" onClick={() => onShot?.(0, 0)}>
          Выстрел
        </button>
      </div>
    ),
  };
});

describe('LocalBattleGame handoff timers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not run turn timers or change the active player while handoff is open', () => {
    render(<LocalBattleGame players={['Alice', 'Bob']} onBack={() => {}} />);

    expect(screen.getByRole('button', { name: 'Я Alice, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME * 2);
    });

    expect(screen.getByRole('button', { name: 'Я Alice, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Я Alice, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Alice');

    fireEvent.click(screen.getByRole('button', { name: 'Выстрел' }));
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(screen.getByRole('button', { name: 'Я Bob, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(STEP_TIME * 4);
    });

    expect(screen.getByRole('button', { name: 'Я Bob, мой ход' })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Я Bob, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Bob');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps player order after each handoff confirmation', () => {
    render(<LocalBattleGame players={['Alice', 'Bob']} onBack={() => {}} />);

    fireEvent.click(screen.getByRole('button', { name: 'Я Alice, мой ход' }));
    fireEvent.click(screen.getByRole('button', { name: 'Выстрел' }));

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(screen.getByRole('button', { name: 'Я Bob, мой ход' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Я Bob, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Bob');

    fireEvent.click(screen.getByRole('button', { name: 'Выстрел' }));

    act(() => {
      vi.advanceTimersByTime(STEP_TIME);
    });

    expect(screen.getByRole('button', { name: 'Я Alice, мой ход' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Я Alice, мой ход' }));
    expect(screen.getByTestId('current-turn').textContent).toBe('Alice');
    expect(screen.getByRole('button', { name: 'Выстрел' })).toBeTruthy();
  });
});
