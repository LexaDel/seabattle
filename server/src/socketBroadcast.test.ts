import type { GameStateEvent } from '@seabattle/game-protocol';
import type { Server as IoServer } from 'socket.io';

import { describe, expect, it, vi } from 'vitest';

vi.mock('./config/env.js', () => ({
  env: {
    AUTH_BYPASS: false,
    JWT_ACCESS_SECRET: 'socket-broadcast-test-secret-at-least-32-characters',
    LOG_LEVEL: 'silent',
  },
}));

vi.mock('./services/user/user.service.js', () => ({
  EMAIL_VERIFICATION_REQUIRED_MESSAGE: 'Email verification is required',
  isEmailVerified: vi.fn(),
}));

import type { RoomService } from './services/room/room.service.js';

import { registerSocketHandlers } from './socket.js';

function createHarness() {
  const emit = vi.fn();
  const to = vi.fn(() => ({ emit }));
  const io = { use: vi.fn(), on: vi.fn(), to } as unknown as IoServer;
  const setGameStateListener = vi.fn();
  const setRoomStateListener = vi.fn();
  const setRoomClosedListener = vi.fn();
  const roomService = { setGameStateListener, setRoomStateListener, setRoomClosedListener } as unknown as RoomService;

  registerSocketHandlers(io, roomService);

  return { emit, to, setGameStateListener, setRoomStateListener };
}

describe('socket game state broadcast', () => {
  it('emits each player view only to that user room', () => {
    const { emit, to, setGameStateListener } = createHarness();
    const listener = setGameStateListener.mock.calls[0][0] as (events: GameStateEvent[]) => void;
    const view1 = { ownField: { size: 10, rows: [] } } as never;
    const view2 = { ownField: { size: 10, rows: [] } } as never;

    listener([
      { userId: 'user-1', view: view1 },
      { userId: 'user-2', view: view2 },
    ]);

    expect(to).toHaveBeenNthCalledWith(1, 'user:user-1');
    expect(to).toHaveBeenNthCalledWith(2, 'user:user-2');
    expect(emit).toHaveBeenNthCalledWith(1, 'game:state', view1);
    expect(emit).toHaveBeenNthCalledWith(2, 'game:state', view2);
  });

  it('emits forfeited room state after the reconnect window', () => {
    const { emit, to, setRoomStateListener } = createHarness();
    const listener = setRoomStateListener.mock.calls[0][0] as (view: { roomCode: string }) => void;
    const view = { roomCode: 'ABC23456', status: 'FORFEITED' };

    listener(view);

    expect(to).toHaveBeenCalledWith('ABC23456');
    expect(emit).toHaveBeenCalledWith('room:state', view);
  });
});
