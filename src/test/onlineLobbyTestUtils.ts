import type { RoomPlayerView, RoomView } from '@seabattle/game-protocol';

export const LOBBY_HOST: RoomPlayerView = {
  id: 'user-1',
  displayName: 'Alice',
  ready: false,
  connected: true,
};

export const LOBBY_GUEST: RoomPlayerView = {
  id: 'user-2',
  displayName: 'Bob',
  ready: false,
  connected: true,
};

export function createRoomView(overrides: Partial<RoomView> = {}): RoomView {
  return {
    roomCode: 'ABC23456',
    status: 'PENDING',
    players: [LOBBY_HOST],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: null,
    game: null,
    ...overrides,
  };
}
