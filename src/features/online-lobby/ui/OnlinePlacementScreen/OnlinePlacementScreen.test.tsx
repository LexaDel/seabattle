import type { RoomPlayerView } from '@seabattle/game-protocol';

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OnlinePlacementScreen } from './OnlinePlacementScreen';

const PLAYERS: RoomPlayerView[] = [
  { id: 'user-1', displayName: 'Alice', ready: true, connected: true },
  { id: 'user-2', displayName: 'Bob', ready: false, connected: true },
];

describe('OnlinePlacementScreen', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });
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
        error="online.error.placementAlreadySubmitted"
        onReady={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert').textContent).toBe('Флот уже подтверждён.');
    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Готово' }) as HTMLButtonElement).disabled).toBe(false);
    expect(container.querySelectorAll('.cell[class*="ship-"]')).toHaveLength(20);
  });

  it('shows the same formatted mm:ss countdown and unobtrusive zero status', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-01-01T12:00:00.000Z'));

    render(
      <OnlinePlacementScreen
        players={PLAYERS}
        currentUserId="user-1"
        isOnline
        onReady={vi.fn()}
        placementDeadline="2026-01-01T12:01:05.000Z"
      />,
    );

    const timer = screen.getByRole('timer', { name: 'Осталось времени на расстановку' });
    expect(timer.textContent).toBe('01:05');
    expect(timer.getAttribute('aria-live')).toBeNull();
    expect(screen.queryByText('Время вышло. Ожидаем ответ сервера.')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(65_000);
    });

    expect(screen.getByRole('timer', { name: 'Осталось времени на расстановку' }).textContent).toBe('00:00');
    expect(screen.getByText('Время вышло. Ожидаем ответ сервера.')).toBeTruthy();
  });

  it('shows a waiting-for-server status while placement submission is pending', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-01-01T12:00:00.000Z'));

    render(
      <OnlinePlacementScreen
        players={PLAYERS}
        currentUserId="user-1"
        isOnline
        isSubmitting
        onReady={vi.fn()}
        placementDeadline="2026-01-01T12:00:30.000Z"
      />,
    );

    expect(screen.getByRole('timer', { name: 'Осталось времени на расстановку' }).textContent).toBe('00:30');
    expect(screen.getByText('Ожидаем ответ сервера.')).toBeTruthy();
  });

  it('waits for authoritative state at zero without auto-submitting placement', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-01-01T12:00:00.000Z'));
    const onReady = vi.fn();

    render(
      <OnlinePlacementScreen
        players={PLAYERS}
        currentUserId="user-1"
        isOnline
        onReady={onReady}
        placementDeadline="2026-01-01T12:00:02.000Z"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Авторасстановка' }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });

    expect(screen.getByRole('timer', { name: 'Осталось времени на расстановку' }).textContent).toBe('00:00');
    expect(screen.getByText('Время вышло. Ожидаем ответ сервера.')).toBeTruthy();
    expect(onReady).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Готово' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
