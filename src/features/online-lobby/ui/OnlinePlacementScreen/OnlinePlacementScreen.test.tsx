import type { RoomPlayerView } from '@seabattle/game-protocol';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { OnlinePlacementScreen } from './OnlinePlacementScreen';

const PLAYERS: RoomPlayerView[] = [
  { id: 'user-1', displayName: 'Alice', ready: true, connected: true },
  { id: 'user-2', displayName: 'Bob', ready: false, connected: true },
];

describe('OnlinePlacementScreen', () => {
  it('shows current authorized user displayName and fixed room participants without name editing', () => {
    render(<OnlinePlacementScreen players={PLAYERS} currentUserId="user-1" isOnline onReady={vi.fn()} />);

    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('Вы')).toBeTruthy();
    expect(screen.getByText('Соперник')).toBeTruthy();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  });

  it('renders the shared placement editor with the online confirmation label', async () => {
    const user = userEvent.setup();
    const onReady = vi.fn();
    const { container } = render(
      <OnlinePlacementScreen players={PLAYERS} currentUserId="user-2" isOnline onReady={onReady} />,
    );

    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Начать бой' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    await user.click(screen.getByRole('button', { name: 'Готово' }));

    expect(onReady).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(20);
  });

  it('disables confirmation and shows offline status without losing the draft', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <OnlinePlacementScreen players={PLAYERS} currentUserId="user-1" isOnline={false} onReady={vi.fn()} />,
    );

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));

    expect(screen.getByText('Нет соединения с сервером.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Готово' }) as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(20);
  });

  it('shows pending state while keeping the editor and draft visible', async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(
      <OnlinePlacementScreen players={PLAYERS} currentUserId="user-1" isOnline onReady={vi.fn()} />,
    );

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    expect((screen.getByRole('button', { name: 'Готово' }) as HTMLButtonElement).disabled).toBe(false);

    rerender(
      <OnlinePlacementScreen players={PLAYERS} currentUserId="user-1" isOnline isSubmitting onReady={vi.fn()} />,
    );

    const pendingButton = screen.getByRole('button', { name: 'Отправляем…' }) as HTMLButtonElement;
    expect(pendingButton.disabled).toBe(true);
    expect(pendingButton.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(20);
  });

  it('shows an error and preserves the current draft for retry', async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(
      <OnlinePlacementScreen players={PLAYERS} currentUserId="user-1" isOnline onReady={vi.fn()} />,
    );

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    rerender(
      <OnlinePlacementScreen
        players={PLAYERS}
        currentUserId="user-1"
        isOnline
        error="Не удалось подтвердить флот."
        onReady={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert').textContent).toBe('Не удалось подтвердить флот.');
    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Готово' }) as HTMLButtonElement).disabled).toBe(false);
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(20);
  });
});
