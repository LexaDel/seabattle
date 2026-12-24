import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makePlayerInfo } from '../../../../src/test/factories';
import { CELL_STATE } from '../cell/cell';
import { createField } from '../field/createField';
import { ply } from '../game/game';
import { Ship } from '../ship/ship';
import { createAiState } from './ai';
import { AI_DIFFICULTY, calculateCoordinate } from './ai';

describe('calculateCoordinate', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('maps current AI behavior to medium difficulty by default', () => {
    expect(createAiState().difficulty).toBe(AI_DIFFICULTY.MEDIUM);
  });

  it('returns a random empty coordinate', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState();

    expect(calculateCoordinate(makePlayerInfo(), aiState)).toEqual({ x: 0, y: 0 });
    expect(randomSpy).toHaveBeenCalledTimes(2);
  });

  it('skips cells that are not empty', () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.1)
      .mockReturnValueOnce(0.1);
    const aiState = createAiState();
    const player = makePlayerInfo();
    player.field[0].cells[0].state = CELL_STATE.HIT;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 1, y: 1 });
  });

  it('starts a tentative search after hitting a multi-deck ship', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 1 });
    expect(randomSpy).toHaveBeenCalledTimes(2);
  });

  it('does not start a tentative search after hitting a one-deck ship', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(1));
    player.field[0].cells[0].ship = 0;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(randomSpy).toHaveBeenCalledTimes(4);
  });

  it('continues along the detected ship orientation', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;
    player.field[0].cells[1].ship = 0;
    player.field[0].cells[2].ship = 0;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 1 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 2 });
  });

  it('continues along a horizontal ship', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;
    player.field[1].cells[0].ship = 0;
    player.field[2].cells[0].ship = 0;
    player.field[0].cells[1].state = CELL_STATE.HIT;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 1, y: 0 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 2, y: 0 });
  });

  it('resets tentative state after the ship is destroyed', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState();
    const player = makePlayerInfo();
    const ship = new Ship(2);
    player.ships.set(0, ship);
    player.field[0].cells[0].ship = 0;
    player.field[0].cells[1].ship = 0;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });

    ship.hit();

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 1 });

    randomSpy.mockReturnValue(0.5);

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 5, y: 5 });
  });

  it('easy does not queue hunt/target steps after hitting a multi-deck ship', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState(AI_DIFFICULTY.EASY);
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });

    player.field[0].cells[0].state = CELL_STATE.HIT;
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 1 });
    expect(aiState.steps).toEqual([]);
    expect(aiState.hits).toEqual([]);
  });

  it('hard prefers parity cells in search mode', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState(AI_DIFFICULTY.HARD);
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(4));

    // candidate parity (size 4) with rng=0 picks first parity cell: (0,0) since 0%4==0
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
  });

  it('hard falls back to hunt/target queue like medium', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const aiState = createAiState(AI_DIFFICULTY.HARD);
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;
    player.field[0].cells[1].ship = 0;
    player.field[0].cells[2].ship = 0;

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 1 });
    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 2 });
  });

  it('easy does not repeat shots and uses deterministic rng', () => {
    const aiState = createAiState(AI_DIFFICULTY.EASY);
    const player = makePlayerInfo();
    let seed = 42;
    const rng = (max: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % max;
    };

    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const { x, y } = calculateCoordinate(player, aiState, rng);
      const key = `${x},${y}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      player.field[x].cells[y].state = CELL_STATE.MISS;
    }

    expect(seen.size).toBe(100);
  });

  it('hard search shots follow parity and do not repeat', () => {
    const aiState = createAiState(AI_DIFFICULTY.HARD);
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(2));
    let seed = 7;
    const rng = (max: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % max;
    };

    const seen = new Set<string>();
    // first 50 shots in search mode with smallest ship size 2 should be on parity cells
    for (let i = 0; i < 50; i++) {
      const { x, y } = calculateCoordinate(player, aiState, rng);
      const key = `${x},${y}`;
      expect(seen.has(key)).toBe(false);
      expect((x + y) % 2).toBe(0);
      seen.add(key);
      player.field[x].cells[y].state = CELL_STATE.MISS;
    }
  });

  it('skips cells around a sunk ship on easy difficulty', () => {
    const player = makePlayerInfo({ field: createField(10), ships: new Map([[0, new Ship(1)]]) });
    player.field[5].cells[5].ship = 0;
    ply(player.field[5].cells[5], player, 'Alice');

    const aiState = createAiState(AI_DIFFICULTY.EASY);
    const seen = new Set<string>();
    let call = 0;
    const rng = (max: number) => call++ % max;

    for (let i = 0; i < 120; i++) {
      const coordinate = calculateCoordinate(player, aiState, rng);
      expect(Math.abs(coordinate.x - 5) <= 1 && Math.abs(coordinate.y - 5) <= 1).toBe(false);
      seen.add(`${coordinate.x},${coordinate.y}`);
    }

    expect(seen.size).toBe(91);
  });

  it('skips cells around a sunk ship during medium search', () => {
    const player = makePlayerInfo({ field: createField(10), ships: new Map([[0, new Ship(1)]]) });
    player.field[5].cells[5].ship = 0;
    ply(player.field[5].cells[5], player, 'Alice');

    const aiState = createAiState(AI_DIFFICULTY.MEDIUM);
    const randomSpy = vi
      .spyOn(Math, 'random')
      .mockReturnValueOnce(5 / 10)
      .mockReturnValueOnce(4 / 10)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(randomSpy).toHaveBeenCalledTimes(4);
  });

  it('discards queued steps that became disabled', () => {
    const player = makePlayerInfo({ field: createField(10), ships: new Map([[0, new Ship(1)]]) });
    player.field[5].cells[5].ship = 0;
    ply(player.field[5].cells[5], player, 'Alice');

    const aiState = createAiState(AI_DIFFICULTY.MEDIUM);
    aiState.steps = [
      { x: 0, y: 0 },
      { x: 5, y: 4 },
    ];

    expect(calculateCoordinate(player, aiState)).toEqual({ x: 0, y: 0 });
    expect(aiState.steps).toEqual([]);
  });

  it('ai states are isolated between games', () => {
    const aiA = createAiState(AI_DIFFICULTY.MEDIUM);
    const aiB = createAiState(AI_DIFFICULTY.MEDIUM);
    const playerA = makePlayerInfo();
    const playerB = makePlayerInfo();

    playerA.ships.set(0, new Ship(3));
    playerA.field[0].cells[0].ship = 0;
    playerB.ships.set(0, new Ship(3));
    playerB.field[0].cells[0].ship = 0;

    const rngA = () => 0;
    const rngB = () => 0;

    expect(calculateCoordinate(playerA, aiA, rngA)).toEqual({ x: 0, y: 0 });
    // B should not be affected by A's queued target steps
    expect(aiB.steps).toEqual([]);
    expect(aiB.hits).toEqual([]);
    expect(calculateCoordinate(playerB, aiB, rngB)).toEqual({ x: 0, y: 0 });
  });
});
