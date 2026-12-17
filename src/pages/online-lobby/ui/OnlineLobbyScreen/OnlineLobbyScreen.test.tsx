import type { PlayerGameView, RoomView } from '@seabattle/game-protocol';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPlayerGameView, createRoomView, LOBBY_GUEST, LOBBY_HOST } from '../../../../test/onlineLobbyTestUtils';
import { OnlineLobbyScreen } from './OnlineLobbyScreen';

interface LobbyMock {
  connectionStatus: 'connecting' | 'online' | 'error';
  room: RoomView | null;
  gameView: PlayerGameView | null;
  restoreCode: string | null;
  error: string | null;
  pendingAction: 'create' | 'join' | 'ready' | 'start' | 'leave' | 'shot' | 'reconnect' | null;
  currentUserId: string;
  createRoom: ReturnType<typeof vi.fn>;
  joinRoom: ReturnType<typeof vi.fn>;
  setReady: ReturnType<typeof vi.fn>;
  startRoom: ReturnType<typeof vi.fn>;
  leaveRoom: ReturnType<typeof vi.fn>;
  surrenderRoom: ReturnType<typeof vi.fn>;
  takeShot: ReturnType<typeof vi.fn>;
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
  reconnectRoom: vi.fn(),
  dismissRestore: vi.fn(),
  retryConnection: vi.fn(),
}));

vi.mock('../../../../features/online-lobby/model/useOnlineLobby', () => ({ useOnlineLobby: () => lobby }));

describe('OnlineLobbyScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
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
    lobby.error = 'Комната не найдена. Проверьте код.';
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
});
