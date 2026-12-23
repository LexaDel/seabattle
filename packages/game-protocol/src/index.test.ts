import { describe, expect, it } from 'vitest';

import {
  GAME_EVENTS,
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
