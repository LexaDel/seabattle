import type { RoomView } from '@seabattle/game-protocol';

import { describe, expect, it } from 'vitest';

import { isInviteRoomExpired } from './isInviteRoomExpired';
import { isReusableInviteRoom } from './isReusableInviteRoom';

const HOST_ID = 'host-1';

function makeRoom(overrides: Partial<RoomView> = {}): RoomView {
  return {
    roomCode: 'ROOM0001',
    status: 'PENDING',
    players: [{ id: HOST_ID, displayName: 'Host', ready: false, connected: true }],
    winnerId: null,
    startedAt: null,
    finishedAt: null,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    game: null,
    placement: null,
    ...overrides,
  };
}

describe('isReusableInviteRoom / isInviteRoomExpired', () => {
  it('checks isReusableInviteRoom rules (status, single host seat, expiry, currentUserId)', () => {
    expect(isReusableInviteRoom(makeRoom(), HOST_ID)).toBe(true);
    expect(isReusableInviteRoom(makeRoom(), undefined)).toBe(true);
    expect(isReusableInviteRoom(makeRoom(), '')).toBe(true);
    expect(isReusableInviteRoom(makeRoom({ expiresAt: null }), HOST_ID)).toBe(true);

    expect(isReusableInviteRoom(makeRoom({ status: 'IN_PROGRESS' }), HOST_ID)).toBe(false);
    expect(
      isReusableInviteRoom(
        makeRoom({
          players: [
            { id: HOST_ID, displayName: 'Host', ready: false, connected: true },
            { id: 'p2', displayName: 'P2', ready: false, connected: true },
          ],
        }),
        HOST_ID,
      ),
    ).toBe(false);
    expect(isReusableInviteRoom(makeRoom({ expiresAt: new Date(Date.now() - 1000).toISOString() }), HOST_ID)).toBe(
      false,
    );
    expect(isReusableInviteRoom(makeRoom(), 'another-user')).toBe(false);
  });

  it('checks isInviteRoomExpired for null, future, past and invalid dates', () => {
    expect(isInviteRoomExpired(makeRoom({ expiresAt: null }))).toBe(false);
    expect(isInviteRoomExpired(makeRoom())).toBe(false);
    expect(isInviteRoomExpired(makeRoom({ expiresAt: 'not-a-date' }))).toBe(false);
    expect(isInviteRoomExpired(makeRoom({ expiresAt: new Date(Date.now() - 10).toISOString() }))).toBe(true);
  });
});
