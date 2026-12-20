import { createPlayerGameView } from '@/test/onlineLobbyTestUtils';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { OnlineGame } from './OnlineGame';

describe('OnlineGame', () => {
  it('renders the server game view and forwards shots', async () => {
    const user = userEvent.setup();
    const onShot = vi.fn();
    const onBack = vi.fn();
    const view = createPlayerGameView();

    render(<OnlineGame view={view} currentUserId="user-1" onShot={onShot} onBack={onBack} />);

    expect(screen.getAllByText('Alice').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bob').length).toBeGreaterThan(0);
    expect(screen.getByText('Вы: Alice')).toBeTruthy();
    expect(screen.getByText('Ваш ход')).toBeTruthy();
    expect(document.querySelectorAll('.cell')).toHaveLength(200);

    await user.click(document.querySelectorAll('.board-pair section')[1].querySelector('.cell') as HTMLElement);

    expect(onShot).toHaveBeenCalledWith(0, 0);

    await user.click(screen.getByRole('button', { name: '← На главную' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows online victory relative to the current user and returns to menu', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const view = createPlayerGameView({
      game: { status: 'FINISHED', currentTurnUserId: null, winnerId: 'user-1' },
    });

    render(<OnlineGame view={view} currentUserId="user-1" onBack={onBack} />);

    expect(screen.getByRole('dialog', { name: 'Победа!' })).toBeTruthy();
    expect(screen.getByText('Победил Alice')).toBeTruthy();
    expect(document.querySelector('.seabattle-field')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'В меню' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows online defeat after surrender', () => {
    const view = createPlayerGameView({
      game: { status: 'FORFEITED', currentTurnUserId: null, winnerId: 'user-2' },
    });

    render(<OnlineGame view={view} currentUserId="user-1" onBack={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Поражение' })).toBeTruthy();
    expect(screen.getByText('Победил Bob')).toBeTruthy();
  });

  it('shows closed without winner as a neutral result', () => {
    const view = createPlayerGameView({
      game: { status: 'FINISHED', currentTurnUserId: null, winnerId: null },
    });

    render(<OnlineGame view={view} currentUserId="user-1" onBack={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Игра окончена' })).toBeTruthy();
    expect(screen.getByText('Завершён без победителя')).toBeTruthy();
  });

  it('shows a neutral result for an unknown online perspective', () => {
    const view = createPlayerGameView({
      game: { status: 'FINISHED', currentTurnUserId: null, winnerId: 'user-2' },
    });

    render(<OnlineGame view={view} currentUserId="unknown-user" onBack={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Игра окончена' })).toBeTruthy();
    expect(screen.getByText('Победил Bob')).toBeTruthy();
    expect(screen.queryByText('Попаданий')).toBeNull();
  });
});
