import type { RoomView } from '@seabattle/game-protocol';

import { SocketRequestError } from '@/shared/api';
import { ERROR_CODES } from '@seabattle/game-protocol';
import { describe, expect, it } from 'vitest';

import { findRecoverableJoinedRoom } from './findRecoverableJoinedRoom';

function makeRoom(overrides: Partial<RoomView> = {}): RoomView {
  return {
    roomCode: 'ABCDEFGH',
    status: 'PENDING',
    players: [{ id: 'me', displayName: 'Я', ready: false, connected: true }],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    game: null,
    placement: null,
    ...overrides,
  };
}

describe('findRecoverableJoinedRoom', () => {
  it('returns room when network error happened after socket already joined invite room', () => {
    const room = makeRoom();
    expect(
      findRecoverableJoinedRoom(new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR), 'ABCDEFGH', room),
    ).toBe(room);
  });

  it('returns null for non-network errors, missing room, other room or finished room', () => {
    const room = makeRoom();
    expect(
      findRecoverableJoinedRoom(new SocketRequestError('conflict', ERROR_CODES.CONFLICT), 'ABCDEFGH', room),
    ).toBeNull();
    expect(
      findRecoverableJoinedRoom(new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR), 'ABCDEFGH', null),
    ).toBeNull();
    expect(
      findRecoverableJoinedRoom(new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR), 'ZZZZZZZZ', room),
    ).toBeNull();
    expect(
      findRecoverableJoinedRoom(
        new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR),
        'ABCDEFGH',
        makeRoom({ status: 'FINISHED' }),
      ),
    ).toBeNull();
    expect(
      findRecoverableJoinedRoom(
        new SocketRequestError('timeout', ERROR_CODES.NETWORK_ERROR),
        'ABCDEFGH',
        makeRoom({ status: 'FORFEITED' }),
      ),
    ).toBeNull();
  });
});
