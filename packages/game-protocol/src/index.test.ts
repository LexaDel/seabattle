// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  battleInviteEventPayloadSchema,
  battleInviteSyncResultSchema,
  ERROR_CODES,
  errorCodeSchema,
  extractErrorCode,
  FRIENDS_EVENTS,
  friendsFriendRemovedPayloadSchema,
  friendsPresenceUpdatedSchema,
  GAME_EVENTS,
  INVITE_EVENTS,
  parseInviteIdPayload,
  parseInviteSendPayload,
  parseInviteSyncPayload,
  isErrorCode,
  parsePlacementPayload,
  parseReadyPayload,
  parseRoomCodePayload,
  parseShotPayload,
  ROOM_EVENTS,
  roomCodeSchema,
  userRoom,
} from './index';

describe('game protocol', () => {
  it('exposes shared event names', () => {
    expect(ROOM_EVENTS.CREATE).toBe('room:create');
    expect(ROOM_EVENTS.STATE).toBe('room:state');
    expect(ROOM_EVENTS.PLACEMENT).toBe('room:placement');
    expect(GAME_EVENTS.SHOT).toBe('game:shot');
    expect(GAME_EVENTS.STATE).toBe('game:state');
    expect(userRoom('user-1')).toBe('user:user-1');
  });

  it('validates friends presence updated payload shape', () => {
    expect(FRIENDS_EVENTS.PRESENCE_UPDATED).toBe('friends:presence:updated');
    expect(friendsPresenceUpdatedSchema.parse({ userId: 'user-1', online: true })).toEqual({
      userId: 'user-1',
      online: true,
    });
    expect(friendsPresenceUpdatedSchema.safeParse({ userId: '', online: true }).success).toBe(false);
    expect(friendsPresenceUpdatedSchema.safeParse({ userId: 'user-1', online: 'yes' }).success).toBe(false);
    expect(friendsPresenceUpdatedSchema.safeParse({ userId: 'user-1', online: true, email: 'a@b.c' }).success).toBe(
      false,
    );
  });

  it('validates invite sync request and snapshot payloads with strict keys', () => {
    expect(INVITE_EVENTS.SYNC).toBe('invite:sync');
    expect(parseInviteSyncPayload(undefined)).toEqual({});
    expect(parseInviteSyncPayload({})).toEqual({});

    for (const bad of [{ userId: 'spoof' }, { roomCode: 'ABC23456' }, 'x']) {
      try {
        parseInviteSyncPayload(bad);
        throw new Error('should reject');
      } catch (error) {
        expect((error as Error & { code?: string }).code).toBe(ERROR_CODES.VALIDATION_ERROR);
      }
    }

    const view = {
      id: 'inv-1',
      roomCode: 'ABC23456',
      initiator: { userId: 'u-a', displayName: 'A' },
      invitee: { userId: 'u-b', displayName: 'B' },
      status: 'PENDING',
      createdAt: '2026-12-29T10:00:00.000Z',
      expiresAt: '2026-12-29T10:01:00.000Z',
      respondedAt: null,
      version: 0,
    };
    expect(battleInviteSyncResultSchema.parse({ incoming: [view], outgoing: [view] })).toEqual({
      incoming: [view],
      outgoing: [view],
    });
    expect(battleInviteSyncResultSchema.safeParse({ incoming: [view], outgoing: [], extra: 1 }).success).toBe(false);
    expect(
      battleInviteSyncResultSchema.safeParse({ incoming: [{ ...view, email: 'a@b.c' }], outgoing: [] }).success,
    ).toBe(false);
  });

  it('validates invite and friend push payloads and exposes stable invite error codes and events', () => {
    expect(INVITE_EVENTS.SEND).toBe('invite:send');
    expect(INVITE_EVENTS.ACCEPT).toBe('invite:accept');
    expect(INVITE_EVENTS.UPDATED).toBe('invite:updated');
    expect(FRIENDS_EVENTS.REQUEST_NEW).toBe('friends:request:new');
    expect(FRIENDS_EVENTS.FRIEND_REMOVED).toBe('friends:friend:removed');

    expect(parseInviteSendPayload({ roomCode: 'abc23456', inviteeId: ' u-1 ' })).toEqual({
      roomCode: 'ABC23456',
      inviteeId: 'u-1',
    });
    expect(parseInviteIdPayload({ inviteId: ' inv-1 ' })).toEqual({ inviteId: 'inv-1' });

    for (const bad of [
      { roomCode: 'abc', inviteeId: 'u-1' },
      { roomCode: 'ABC23456', inviteeId: '' },
    ]) {
      try {
        parseInviteSendPayload(bad);
        throw new Error('should reject');
      } catch (error) {
        expect((error as Error & { code?: string }).code).toBe(ERROR_CODES.VALIDATION_ERROR);
      }
    }
    expect(() => parseInviteIdPayload({})).toThrow();

    const view = {
      id: 'i-1',
      roomCode: 'ABC23456',
      initiator: { userId: 'u-1', displayName: 'A' },
      invitee: { userId: 'u-2', displayName: 'B' },
      status: 'PENDING',
      createdAt: '2026-12-28T12:00:00.000Z',
      expiresAt: '2026-12-28T12:01:00.000Z',
      respondedAt: null,
      version: 0,
    };
    expect(battleInviteEventPayloadSchema.safeParse({ invite: view }).success).toBe(true);
    expect(battleInviteEventPayloadSchema.safeParse({ invite: { ...view, status: 'BAD' } }).success).toBe(false);
    expect(friendsFriendRemovedPayloadSchema.safeParse({ friendId: 'u-1' }).success).toBe(true);

    for (const code of [
      'NOT_FRIENDS',
      'FRIEND_OFFLINE',
      'INVITE_EXPIRED',
      'INVITE_NOT_PENDING',
      'INVITE_ROOM_UNAVAILABLE',
    ]) {
      expect(isErrorCode(code)).toBe(true);
    }
  });

  it('exposes stable error codes and validates unknown values', () => {
    expect(ERROR_CODES.UNAUTHORIZED).toBe('UNAUTHORIZED');
    expect(ERROR_CODES.NETWORK_ERROR).toBe('NETWORK_ERROR');
    expect(errorCodeSchema.parse('NOT_FOUND')).toBe('NOT_FOUND');
    expect(isErrorCode('NOT_FOUND')).toBe(true);
    expect(isErrorCode('SOME_FUTURE_CODE')).toBe(false);
    expect(isErrorCode(42)).toBe(false);
  });

  it('extracts a valid error code from error-like objects', () => {
    expect(extractErrorCode(new Error('Failed'))).toBeNull();
    expect(extractErrorCode(Object.assign(new Error('Failed'), { code: ERROR_CODES.NETWORK_ERROR }))).toBe(
      ERROR_CODES.NETWORK_ERROR,
    );
    expect(extractErrorCode({ code: ERROR_CODES.CONFLICT })).toBe(ERROR_CODES.CONFLICT);
    expect(
      extractErrorCode(Object.assign(new Error('Handshake failed'), { data: { code: ERROR_CODES.UNAUTHORIZED } })),
    ).toBe(ERROR_CODES.UNAUTHORIZED);
    expect(extractErrorCode({ data: { code: ERROR_CODES.EMAIL_NOT_VERIFIED } })).toBe(ERROR_CODES.EMAIL_NOT_VERIFIED);
    expect(extractErrorCode({ data: { code: 'SOME_FUTURE_CODE' } })).toBeNull();
    expect(extractErrorCode({ code: 'SOME_FUTURE_CODE' })).toBeNull();
    expect(extractErrorCode(null)).toBeNull();
    expect(extractErrorCode('NOT_FOUND')).toBeNull();
  });

  it('marks payload validation errors with a stable code', () => {
    try {
      parseRoomCodePayload({});
      throw new Error('should have thrown');
    } catch (error) {
      expect((error as Error & { code?: string }).code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
  });

  it('normalizes a valid room code', () => {
    expect(roomCodeSchema.parse(' abc23456 ')).toBe('ABC23456');
    expect(parseRoomCodePayload({ roomCode: 'abc23456' })).toEqual({ roomCode: 'ABC23456' });
  });

  it('rejects invalid room codes and payloads', () => {
    expect(() => parseRoomCodePayload({})).toThrow('Room code is required');
    expect(() => parseRoomCodePayload({ roomCode: 42 })).toThrow('Room code is required');
    expect(() => parseRoomCodePayload({ roomCode: 'short' })).toThrow('Invalid room code');
    expect(() => parseRoomCodePayload({ roomCode: 'ABC23456', extra: true })).toThrow();
  });

  it('validates readiness payloads', () => {
    expect(parseReadyPayload({ roomCode: 'ABC23456', ready: true })).toEqual({
      roomCode: 'ABC23456',
      ready: true,
    });
    expect(() => parseReadyPayload({ roomCode: 'ABC23456' })).toThrow('Ready flag is required');
    expect(() => parseReadyPayload({ roomCode: 'ABC23456', ready: 'yes' })).toThrow('Ready flag must be a boolean');
  });

  it('validates shot coordinates', () => {
    expect(parseShotPayload({ roomCode: 'ABC23456', x: 0, y: 9 })).toEqual({
      roomCode: 'ABC23456',
      x: 0,
      y: 9,
    });
    expect(() => parseShotPayload({ roomCode: 'ABC23456' })).toThrow('Coordinates are required');
    expect(() => parseShotPayload({ roomCode: 'ABC23456', x: '0', y: 0 })).toThrow('Coordinates must be numbers');
    expect(() => parseShotPayload({ roomCode: 'ABC23456', x: 0.5, y: 0 })).toThrow(
      'Coordinates must be integers from 0 to 9',
    );
    expect(() => parseShotPayload({ roomCode: 'ABC23456', x: 10, y: 0 })).toThrow(
      'Coordinates must be integers from 0 to 9',
    );
    expect(() => parseShotPayload({ roomCode: 'ABC23456', x: -1, y: 0 })).toThrow(
      'Coordinates must be integers from 0 to 9',
    );
  });

  it('validates placement payloads', () => {
    const ships = createPlacementShips();

    expect(parsePlacementPayload({ roomCode: 'ABC23456', ships })).toEqual({
      roomCode: 'ABC23456',
      ships,
    });
    expect(parsePlacementPayload({ roomCode: 'abc23456', ships }).roomCode).toBe('ABC23456');
  });

  it('rejects invalid placement payloads', () => {
    const ships = createPlacementShips();

    expect(() => parsePlacementPayload({ roomCode: 'ABC23456' })).toThrow('Ships are required');
    expect(() => parsePlacementPayload({ roomCode: 'ABC23456', ships: 'fleet' })).toThrow('Ships must be an array');
    expect(() => parsePlacementPayload({ roomCode: 'ABC23456', ships: ships.slice(0, 9) })).toThrow(
      'Fleet must contain exactly 10 ships',
    );
    expect(() =>
      parsePlacementPayload({ roomCode: 'ABC23456', ships: [...ships.slice(0, 9), { ...ships[9], id: 0 }] }),
    ).toThrow('Ship ids must be unique');
    expect(() =>
      parsePlacementPayload({ roomCode: 'ABC23456', ships: [...ships.slice(0, 9), { ...ships[9], id: 10 }] }),
    ).toThrow('Ship id must be an integer from 0 to 9');
    expect(() =>
      parsePlacementPayload({ roomCode: 'ABC23456', ships: [...ships.slice(0, 9), { ...ships[9], id: -1 }] }),
    ).toThrow('Ship id must be an integer from 0 to 9');
    expect(() =>
      parsePlacementPayload({ roomCode: 'ABC23456', ships: [...ships.slice(0, 9), { ...ships[9], x: 10 }] }),
    ).toThrow('Coordinates must be integers from 0 to 9');
    expect(() =>
      parsePlacementPayload({ roomCode: 'ABC23456', ships: [...ships.slice(0, 9), { ...ships[9], y: 0.5 }] }),
    ).toThrow('Coordinates must be integers from 0 to 9');
    expect(() =>
      parsePlacementPayload({
        roomCode: 'ABC23456',
        ships: [...ships.slice(0, 9), { ...ships[9], orientation: 'diagonal' }],
      }),
    ).toThrow('Ship orientation must be horizontal or vertical');
    expect(() =>
      parsePlacementPayload({
        roomCode: 'ABC23456',
        ships: ships.map((ship, index) => (index === 0 ? { ...ship, extra: true } : ship)),
      }),
    ).toThrow();
    expect(() => parsePlacementPayload({ roomCode: 'ABC23456', ships, extra: true })).toThrow();
  });
});

function createPlacementShips() {
  return Array.from({ length: 10 }, (_item, id) => ({
    id,
    x: id,
    y: 0,
    orientation: id % 2 === 0 ? ('horizontal' as const) : ('vertical' as const),
  }));
}
