import type { MessageKey } from '@/shared/i18n';
import type { PlayerGameView, RoomView } from '@seabattle/game-protocol';

import { I18nTestProvider, LocaleSwitchButton } from '@/test/authTestUtils';
import { createPlayerGameView, createRoomView, LOBBY_GUEST, LOBBY_HOST } from '@/test/onlineLobbyTestUtils';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OnlineLobbyScreen } from './OnlineLobbyScreen';

interface LobbyMock {
  connectionStatus: 'connecting' | 'online' | 'error';
  room: RoomView | null;
  gameView: PlayerGameView | null;
  restoreCode: string | null;
  error: MessageKey | null;
  pendingAction: 'create' | 'join' | 'ready' | 'start' | 'leave' | 'shot' | 'reconnect' | 'placement' | null;
  currentUserId: string;
  createRoom: ReturnType<typeof vi.fn>;
  joinRoom: ReturnType<typeof vi.fn>;
  setReady: ReturnType<typeof vi.fn>;
  startRoom: ReturnType<typeof vi.fn>;
  leaveRoom: ReturnType<typeof vi.fn>;
  surrenderRoom: ReturnType<typeof vi.fn>;
  takeShot: ReturnType<typeof vi.fn>;
  submitPlacement: ReturnType<typeof vi.fn>;
  reconnectRoom: ReturnType<typeof vi.fn>;
  dismissRestore: ReturnType<typeof vi.fn>;
  retryConnection: ReturnType<typeof vi.fn>;
}

const lobby = vi.hoisted((): LobbyMock => ({
  connectionStatus: 'online',
  room: null,
  gameView: null,
  restoreCode: null,
  error: null,
  pendingAction: null,
  currentUserId: 'user-1',
  createRoom: vi.fn(),
  joinRoom: vi.fn(),
  setReady: vi.fn(),
  startRoom: vi.fn(),
  leaveRoom: vi.fn(),
  surrenderRoom: vi.fn(),
  takeShot: vi.fn(),
  submitPlacement: vi.fn(),
  reconnectRoom: vi.fn(),
  dismissRestore: vi.fn(),
  retryConnection: vi.fn(),
}));

vi.mock('../../../../features/online-lobby/model/useOnlineLobby', () => ({ useOnlineLobby: () => lobby }));

describe('OnlineLobbyScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useRealTimers();
    Object.assign(lobby, {
      connectionStatus: 'online',
      room: null,
      gameView: null,
      restoreCode: null,
      error: null,
      pendingAction: null,
      currentUserId: 'user-1',
    });
    lobby.joinRoom.mockResolvedValue(true);
    lobby.leaveRoom.mockResolvedValue(true);
  });

  it('creates a room and joins by code', async () => {
    const user = userEvent.setup();
    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Создать комнату' }));
    expect(lobby.createRoom).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText('Код комнаты'), 'abc23456');
    await user.click(screen.getByRole('button', { name: 'Войти по коду' }));

    expect(lobby.joinRoom).toHaveBeenCalledWith('ABC23456');
  });

  it('offers to restore a room after a reload', async () => {
    const user = userEvent.setup();
    lobby.restoreCode = 'ABC23456';
    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(screen.getByText(/Найдена комната/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Восстановить игру' }));
    expect(lobby.reconnectRoom).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Не сейчас' }));
    expect(lobby.dismissRestore).toHaveBeenCalledTimes(1);
  });

  it('renders the online game and forwards a shot', async () => {
    const user = userEvent.setup();
    lobby.room = createRoomView({ status: 'IN_PROGRESS' });
    lobby.gameView = createPlayerGameView();
    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(document.querySelectorAll('.cell')).toHaveLength(200);

    await user.click(document.querySelectorAll('.board-pair section')[1].querySelector('.cell') as HTMLElement);

    expect(lobby.takeShot).toHaveBeenCalledWith(0, 0);
  });

  it('shows the room code, waits for an opponent and toggles readiness', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    lobby.room = createRoomView();
    render(<OnlineLobbyScreen onBack={onBack} />);

    expect(screen.getByText('ABC23456')).toBeTruthy();
    expect(screen.getByText('Ожидаем соперника…')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Я готов' }));
    expect(lobby.setReady).toHaveBeenCalledWith(true);

    await user.click(screen.getByRole('button', { name: 'Покинуть комнату' }));

    await waitFor(() => {
      expect(onBack).toHaveBeenCalledTimes(1);
    });
  });

  it('lets the host start when both players are ready', async () => {
    const user = userEvent.setup();
    lobby.room = createRoomView({
      players: [
        { ...LOBBY_HOST, ready: true },
        { ...LOBBY_GUEST, ready: true },
      ],
    });
    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(screen.getByText('Оба игрока готовы.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Начать игру' }));

    expect(lobby.startRoom).toHaveBeenCalledTimes(1);
  });

  it('hides the start button from a guest and shows errors', () => {
    lobby.currentUserId = 'user-2';
    lobby.room = createRoomView({ players: [LOBBY_HOST, LOBBY_GUEST] });
    lobby.error = 'online.error.roomNotFound';
    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'Начать игру' })).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('Комната не найдена. Проверьте код.');
  });

  it('retries a failed connection', async () => {
    const user = userEvent.setup();
    lobby.connectionStatus = 'error';
    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Повторить подключение' }));

    expect(lobby.retryConnection).toHaveBeenCalledTimes(1);
  });

  it('shows connection status for connecting, online and error states', () => {
    lobby.connectionStatus = 'connecting';
    const { rerender } = render(<OnlineLobbyScreen onBack={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toBe('Подключаемся к серверу…');

    lobby.connectionStatus = 'online';
    rerender(<OnlineLobbyScreen onBack={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toBe('Сервер доступен');

    lobby.connectionStatus = 'error';
    rerender(<OnlineLobbyScreen onBack={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toBe('Нет соединения с сервером');
  });

  it('shows pending states for create, join and reconnect actions', () => {
    lobby.pendingAction = 'create';
    const { rerender } = render(<OnlineLobbyScreen onBack={vi.fn()} />);

    const createButton = screen.getByRole('button', { name: 'Создаём…' }) as HTMLButtonElement;
    expect(createButton.disabled).toBe(true);
    expect(createButton.getAttribute('aria-busy')).toBe('true');

    lobby.pendingAction = 'join';
    rerender(<OnlineLobbyScreen onBack={vi.fn()} />);

    const joinButton = screen.getByRole('button', { name: 'Входим…' }) as HTMLButtonElement;
    expect(joinButton.disabled).toBe(true);
    expect(joinButton.getAttribute('aria-busy')).toBe('true');

    lobby.restoreCode = 'ABC23456';
    lobby.pendingAction = 'reconnect';
    rerender(<OnlineLobbyScreen onBack={vi.fn()} />);

    const reconnectButton = screen.getByRole('button', { name: 'Восстанавливаем…' }) as HTMLButtonElement;
    expect(reconnectButton.disabled).toBe(true);
    expect(reconnectButton.getAttribute('aria-busy')).toBe('true');
    expect((screen.getByRole('button', { name: 'Не сейчас' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows pending states for ready, start and leave actions', () => {
    lobby.room = createRoomView({
      players: [
        { ...LOBBY_HOST, ready: true },
        { ...LOBBY_GUEST, ready: true },
      ],
    });
    lobby.pendingAction = 'ready';
    const { rerender } = render(<OnlineLobbyScreen onBack={vi.fn()} />);

    const readyButton = screen.getByRole('button', { name: 'Сохраняем…' }) as HTMLButtonElement;
    expect(readyButton.disabled).toBe(true);
    expect(readyButton.getAttribute('aria-busy')).toBe('true');

    lobby.pendingAction = 'start';
    rerender(<OnlineLobbyScreen onBack={vi.fn()} />);

    const startButton = screen.getByRole('button', { name: 'Начинаем…' }) as HTMLButtonElement;
    expect(startButton.disabled).toBe(true);
    expect(startButton.getAttribute('aria-busy')).toBe('true');

    lobby.pendingAction = 'leave';
    rerender(<OnlineLobbyScreen onBack={vi.fn()} />);

    const leaveButton = screen.getByRole('button', { name: 'Выходим…' }) as HTMLButtonElement;
    expect(leaveButton.disabled).toBe(true);
    expect(leaveButton.getAttribute('aria-busy')).toBe('true');
  });

  it('surrender leaves the active game through the online game back action', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    lobby.room = createRoomView({ status: 'IN_PROGRESS' });
    lobby.gameView = createPlayerGameView();
    lobby.surrenderRoom.mockResolvedValue(true);
    render(<OnlineLobbyScreen onBack={onBack} />);

    await user.click(screen.getByRole('button', { name: '← На главную' }));

    expect(lobby.surrenderRoom).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(onBack).toHaveBeenCalledTimes(1);
    });
  });

  it('shows the surrender pending state on the online game back action', () => {
    lobby.room = createRoomView({ status: 'IN_PROGRESS' });
    lobby.gameView = createPlayerGameView();
    lobby.pendingAction = 'leave';
    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    const backButton = screen.getByRole('button', { name: 'Выходим…' }) as HTMLButtonElement;
    expect(backButton.disabled).toBe(true);
    expect(backButton.getAttribute('aria-busy')).toBe('true');
  });

  it('leaves a finished online game from the game over action without surrendering', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    lobby.room = createRoomView({ status: 'FINISHED', winnerId: 'user-1' });
    lobby.gameView = createPlayerGameView({
      game: { status: 'FINISHED', currentTurnUserId: null, winnerId: 'user-1' },
    });
    lobby.leaveRoom.mockResolvedValue(true);
    render(<OnlineLobbyScreen onBack={onBack} />);

    expect(screen.getByRole('dialog', { name: 'Победа!' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'В меню' }));

    expect(lobby.surrenderRoom).not.toHaveBeenCalled();
    expect(lobby.leaveRoom).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(onBack).toHaveBeenCalledTimes(1);
    });
  });

  it('shows placement editor for an unconfirmed player during placement phase', async () => {
    const user = userEvent.setup();
    lobby.room = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2099-01-01T12:02:00.000Z', readyPlayerIds: [] },
    });

    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Готово' })).toBeTruthy();
    expect(screen.queryByText('Флот готов')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Авторасстановка' }));
    await user.click(screen.getByRole('button', { name: 'Готово' }));

    expect(lobby.submitPlacement).toHaveBeenCalledTimes(1);
  });

  it('shows waiting handoff for a confirmed player during placement phase', async () => {
    const user = userEvent.setup();
    lobby.room = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2099-01-01T12:02:00.000Z', readyPlayerIds: ['user-1'] },
    });

    const { container } = render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Флот готов' })).toBeTruthy();
    expect(screen.getByText('Ожидаем, пока соперник расставит корабли')).toBeTruthy();
    expect(screen.getByText('Вы — флот готов')).toBeTruthy();
    expect(screen.getByText('Соперник — расставляет корабли')).toBeTruthy();
    expect(screen.getByRole('timer', { name: 'Осталось времени на расстановку' })).toBeTruthy();
    expect(container.querySelector('.seabattle-field')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Готово' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Покинуть комнату' }));
    expect(lobby.leaveRoom).toHaveBeenCalledTimes(1);
  });

  it('shows both players as ready on waiting handoff when readyPlayerIds contains both', () => {
    lobby.room = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2099-01-01T12:02:00.000Z', readyPlayerIds: ['user-1', 'user-2'] },
    });

    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(screen.getByText('Вы — флот готов')).toBeTruthy();
    expect(screen.getByText('Соперник — флот готов')).toBeTruthy();
  });

  it('keeps waiting for authoritative state at zero without switching to battle locally', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-01-01T12:00:00.000Z'));
    lobby.room = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2026-01-01T12:00:01.000Z', readyPlayerIds: ['user-1'] },
    });

    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });

    expect(screen.getByRole('heading', { name: 'Флот готов' })).toBeTruthy();
    expect(screen.getByRole('timer', { name: 'Осталось времени на расстановку' }).textContent).toBe('00:00');
    expect(screen.getByText('Время вышло. Ожидаем ответ сервера.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Расстановка кораблей' })).toBeNull();
    expect(lobby.submitPlacement).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it('keeps placement editor visible while placement submission is pending', () => {
    lobby.room = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2099-01-01T12:02:00.000Z', readyPlayerIds: ['user-1'] },
    });
    lobby.pendingAction = 'placement';

    render(<OnlineLobbyScreen onBack={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Расстановка кораблей' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Отправляем…' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Флот готов' })).toBeNull();
  });

  it('re-renders a visible lobby error in the new locale after switching language', async () => {
    const user = userEvent.setup();
    lobby.error = 'online.error.invalidRoomCode';

    render(
      <I18nTestProvider>
        <LocaleSwitchButton locale="en" />
        <OnlineLobbyScreen onBack={vi.fn()} />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('alert').textContent).toBe('Введите код комнаты: 8 букв или цифр.');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Enter room code: 8 letters or digits.');
    });
    expect(screen.getByRole('heading', { name: 'Online game' })).toBeTruthy();
  });

  it('re-renders a visible placement error in the new locale after switching language', async () => {
    const user = userEvent.setup();
    lobby.room = createRoomView({
      players: [LOBBY_HOST, LOBBY_GUEST],
      placement: { deadline: '2099-01-01T12:02:00.000Z', readyPlayerIds: [] },
    });
    lobby.error = 'online.error.placementAlreadySubmitted';

    render(
      <I18nTestProvider>
        <LocaleSwitchButton locale="en" />
        <OnlineLobbyScreen onBack={vi.fn()} />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('alert').textContent).toBe('Флот уже подтверждён.');

    await user.click(screen.getByRole('button', { name: 'switch-en' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Fleet is already confirmed.');
    });
    expect(screen.getByRole('heading', { name: 'Ship placement' })).toBeTruthy();
  });
});
