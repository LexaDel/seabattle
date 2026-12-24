import type { ReactNode } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { fireEvent, screen, within } from '@testing-library/react';
import { render as rtlRender } from '@testing-library/react';
const render = (ui: ReactNode) =>
  rtlRender(ui, {
    wrapper: ({ children }: { children: ReactNode }) => <I18nTestProvider>{children}</I18nTestProvider>,
  });
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { GameOver } from './GameOver';

const stats = [
  { label: 'Попаданий', value: 12 },
  { label: 'Промахов', value: 8 },
  { label: 'Точность', value: '60%' },
  { label: 'Потоплено', value: 10 },
];

describe('GameOver', () => {
  it('renders a victory dialog with the winner and real stats', () => {
    render(<GameOver outcome="win" winner="Alice" hasWinner stats={stats} onBack={vi.fn()} />);

    const modalRoot = document.body.querySelector('.game-over');

    expect(modalRoot?.classList.contains('game-over')).toBe(true);
    expect(modalRoot?.classList.contains('game-over--win')).toBe(true);
    const dialog = screen.getByRole('dialog', { name: 'Победа!' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('Победил Alice')).toBeTruthy();
    expect(screen.getByText('Попаданий')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Точность')).toBeTruthy();
    expect(screen.getByText('60%')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'В меню' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ещё раз/ })).toBeNull();
    expect(document.body.textContent).not.toContain('Демо: победа');
  });

  it('renders a defeat relative to the current player', () => {
    render(<GameOver outcome="loss" winner="Bob" hasWinner stats={stats} onBack={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Поражение' })).toBeTruthy();
    expect(screen.getByText('Победил Bob')).toBeTruthy();
  });

  it('renders a neutral result without a winner', () => {
    render(<GameOver outcome="neutral" winner="Alice" hasWinner={false} onBack={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Игра окончена' })).toBeTruthy();
    expect(screen.getByText('Победил Alice')).toBeTruthy();
  });

  it('renders closed game without a winner', () => {
    render(<GameOver outcome="neutral" hasWinner={false} onBack={vi.fn()} />);

    expect(screen.getByText('Завершён без победителя')).toBeTruthy();
    expect(screen.queryByText(/Победил/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Ещё раз/ })).toBeNull();
    expect(document.body.querySelector('.game-over__stats')).toBeNull();
  });

  it('uses a neutral subtitle when the winner is unknown', () => {
    render(<GameOver outcome="neutral" hasWinner onBack={vi.fn()} />);

    expect(screen.getByText('Победитель неизвестен')).toBeTruthy();
  });

  it('focuses the action, traps Tab inside the dialog and handles Escape/backdrop as inert', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();

    render(<GameOver winner="Alice" onBack={onBack} />);

    const backButton = screen.getByRole('button', { name: 'В меню' });
    expect(document.activeElement).toBe(backButton);

    await user.tab();
    expect(document.activeElement).toBe(backButton);

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(backButton);

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();

    const backdrop = document.body.querySelector('.game-over') as HTMLElement;
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'В меню' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('returns focus to the previously focused element on unmount', () => {
    const { rerender } = render(<button type="button">Открыть</button>);
    const trigger = screen.getByRole('button', { name: 'Открыть' });

    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    rerender(
      <>
        <button type="button">Открыть</button>
        <GameOver winner="Alice" onBack={vi.fn()} />
      </>,
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'В меню' }));

    rerender(<button type="button">Открыть</button>);
    expect(document.activeElement).toBe(trigger);
  });

  it('shows a pending state for the back action', () => {
    const onBack = vi.fn();
    render(<GameOver winner="Alice" onBack={onBack} backPending />);

    const button = screen.getByRole('button', { name: 'Выходим…' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
  });
});
