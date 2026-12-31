import type { PlacementPayload } from '@seabattle/game-protocol';

import { describe, expect, it } from 'vitest';

import type { GameWithPlayers } from '../game/game.service.js';
import type { RoomMeta } from './room.model.js';

import { liveMatchDataSchema } from '../game/liveMatch.js';
import { applyShot, createBattle } from './room.battle.js';
import { buildLiveMatchData } from './room.liveMatch.js';
import { toPreparedPlacement } from './room.placement.js';

const PLAYER1_SHIPS: PlacementPayload['ships'] = [
  { id: 9, x: 0, y: 0, orientation: 'horizontal' },
  { id: 7, x: 5, y: 0, orientation: 'horizontal' },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' },
  { id: 6, x: 0, y: 4, orientation: 'vertical' },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' },
  { id: 3, x: 3, y: 9, orientation: 'horizontal' },
];

const PLAYER2_SHIPS: PlacementPayload['ships'] = [
  { id: 9, x: 6, y: 0, orientation: 'horizontal' },
  { id: 7, x: 0, y: 0, orientation: 'horizontal' },
  { id: 8, x: 0, y: 2, orientation: 'horizontal' },
  { id: 4, x: 5, y: 2, orientation: 'horizontal' },
  { id: 5, x: 8, y: 2, orientation: 'horizontal' },
  { id: 6, x: 0, y: 4, orientation: 'vertical' },
  { id: 0, x: 3, y: 5, orientation: 'horizontal' },
  { id: 1, x: 6, y: 6, orientation: 'horizontal' },
  { id: 2, x: 9, y: 9, orientation: 'horizontal' },
  { id: 3, x: 4, y: 9, orientation: 'horizontal' },
];

const game = {
  id: 'game-1',
  roomCode: 'ABC23456',
  player1Id: 'user-1',
  player2Id: 'user-2',
  status: 'IN_PROGRESS',
  startedAt: new Date(),
  player1: { id: 'user-1', email: 'host@example.com', displayName: 'Host' },
  player2: { id: 'user-2', email: 'guest@example.com', displayName: 'Guest' },
} as GameWithPlayers;

function createMeta(): RoomMeta {
  const player1Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER1_SHIPS });
  const player2Placement = toPreparedPlacement({ roomCode: 'ABC23456', ships: PLAYER2_SHIPS });

  return {
    game,
    battle: createBattle(game, player1Placement, player2Placement),
    ready: new Map([
      ['user-1', true],
      ['user-2', true],
    ]),
    connections: new Map(),
  };
}

describe('buildLiveMatchData', () => {
  it('builds valid zero-stat live data with both own-field snapshots', () => {
    const meta = createMeta();
    const data = buildLiveMatchData(meta);

    expect(liveMatchDataSchema.safeParse(data).success).toBe(true);
    expect(data?.player1.shots).toBe(0);
    expect(data?.player1.hits).toBe(0);
    expect(data?.player1.misses).toBe(0);
    expect(data?.player1.shipStats).toEqual([
      { shipSize: 1, count: 0 },
      { shipSize: 2, count: 0 },
      { shipSize: 3, count: 0 },
      { shipSize: 4, count: 0 },
    ]);
    expect(data?.player1.board.fieldSize).toBe(10);
    expect(data?.player1.board.cells).toHaveLength(100);
    expect(data?.player2.board.cells).toHaveLength(100);
    expect(data?.player1.board.ships.find((ship) => ship.id === 9)?.cells).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
    expect(data?.player2.board.ships.find((ship) => ship.id === 9)?.cells).toEqual([
      { x: 6, y: 0 },
      { x: 7, y: 0 },
      { x: 8, y: 0 },
      { x: 9, y: 0 },
    ]);
  });

  it('records hits, misses and sunk ships for the shooter and final hit states on the target board', () => {
    const meta = createMeta();

    applyShot(meta, 'user-1', { x: 3, y: 5 });

    const data = buildLiveMatchData(meta)!;

    expect(liveMatchDataSchema.safeParse(data).success).toBe(true);
    expect(data.player1.shots).toBe(1);
    expect(data.player1.hits).toBe(1);
    expect(data.player1.misses).toBe(0);
    expect(data.player1.shipStats).toEqual([
      { shipSize: 1, count: 1 },
      { shipSize: 2, count: 0 },
      { shipSize: 3, count: 0 },
      { shipSize: 4, count: 0 },
    ]);
    expect(data.player2.shots).toBe(0);
    expect(data.player1.board.cells.find((cell) => cell.x === 3 && cell.y === 5)?.state).toBe('empty');
    expect(data.player2.board.cells.find((cell) => cell.x === 3 && cell.y === 5)).toEqual({
      x: 3,
      y: 5,
      state: 'sunk',
      shipId: 0,
    });
    expect(data.player2.board.cells.find((cell) => cell.x === 3 && cell.y === 4)).toEqual({
      x: 3,
      y: 4,
      state: 'miss',
      shipId: null,
      auto: true,
    });
    expect(data.player2.board.ships.find((ship) => ship.id === 0)?.sunk).toBe(true);
  });

  it('does not count automatically disabled cells as misses', () => {
    const meta = createMeta();

    applyShot(meta, 'user-1', { x: 3, y: 5 });
    applyShot(meta, 'user-1', { x: 9, y: 5 });
    applyShot(meta, 'user-2', { x: 9, y: 0 });

    const data = buildLiveMatchData(meta)!;

    expect(data.player1.shots).toBe(2);
    expect(data.player1.hits).toBe(1);
    expect(data.player1.misses).toBe(1);
    expect(data.player2.shots).toBe(1);
    expect(data.player2.hits).toBe(0);
    expect(data.player2.misses).toBe(1);
    expect(data.player2.shots).toBe(data.player2.hits + data.player2.misses);
    expect(data.player2.board.cells.find((cell) => cell.x === 9 && cell.y === 5)).toEqual({
      x: 9,
      y: 5,
      state: 'miss',
      shipId: null,
    });
    expect(data.player1.board.cells.find((cell) => cell.x === 9 && cell.y === 0)).toEqual({
      x: 9,
      y: 0,
      state: 'miss',
      shipId: null,
    });
  });

  it('returns undefined when battle state or second player is unavailable', () => {
    expect(buildLiveMatchData({ ...createMeta(), battle: undefined })).toBeUndefined();
    expect(
      buildLiveMatchData({
        ...createMeta(),
        game: { ...game, player2Id: null } as GameWithPlayers,
      }),
    ).toBeUndefined();
  });
});
