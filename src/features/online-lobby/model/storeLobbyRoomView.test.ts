import type { PlayerGameView, RoomView } from '@seabattle/game-protocol';

import { beforeEach, describe, expect, it } from 'vitest';

import { getCurrentLobbyRestoreCode, getCurrentLobbyRoom, storeLobbyRoomView } from './index';
import { useOnlineLobbyStore } from './onlineLobbyStore';

function makeRoom(roomCode = 'ABCDEFGH', status: RoomView['status'] = 'PENDING'): RoomView {
  return {
    roomCode,
    status,
    players: [
      { id: 'host-1', displayName: 'Инициатор', ready: false, connected: true },
      { id: 'me', displayName: 'Я', ready: false, connected: true },
    ],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    game: null,
    placement: null,
  };
}

const fakeGameView = { marker: true } as unknown as PlayerGameView;

describe('storeLobbyRoomView', () => {
  beforeEach(() => {
    useOnlineLobbyStore.getState().reset();
    window.sessionStorage.clear();
  });

  it('stores room and restoreCode in memory and sessionStorage, clears stale lobby error and gameView', () => {
    useOnlineLobbyStore.getState().setError('online.error.invalidRoomCode');
    useOnlineLobbyStore.getState().setGameView(fakeGameView);
    useOnlineLobbyStore.getState().setRoom(makeRoom('OLDROOM1'));

    const nextRoom = makeRoom('ABCDEFGH');
    storeLobbyRoomView(nextRoom);

    expect(getCurrentLobbyRoom()).toEqual(nextRoom);
    expect(getCurrentLobbyRestoreCode()).toBe('ABCDEFGH');
    expect(window.sessionStorage.getItem('seabattle.online.roomCode')).toBe('ABCDEFGH');
    expect(useOnlineLobbyStore.getState().error).toBeNull();
    expect(useOnlineLobbyStore.getState().gameView).toBeNull();
  });

  it('keeps current gameView only for same still-running room and resets it for PENDING or different room', () => {
    const running = makeRoom('ABCDEFGH', 'IN_PROGRESS');
    useOnlineLobbyStore.getState().setRoom(running);
    useOnlineLobbyStore.getState().setGameView(fakeGameView);

    storeLobbyRoomView(running);
    expect(useOnlineLobbyStore.getState().gameView).toBe(fakeGameView);

    storeLobbyRoomView(makeRoom('ABCDEFGH', 'PENDING'));
    expect(useOnlineLobbyStore.getState().gameView).toBeNull();

    useOnlineLobbyStore.getState().setGameView(fakeGameView);
    storeLobbyRoomView(makeRoom('ZZZROOM2', 'IN_PROGRESS'));
    expect(useOnlineLobbyStore.getState().gameView).toBeNull();
  });
});
