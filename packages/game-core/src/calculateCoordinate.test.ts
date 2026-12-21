import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makePlayerInfo } from '../../../src/test/factories';
import { createAiState } from './ai';
import { AI_DIFFICULTY, calculateCoordinate } from './ai';
import { CELL_STATE } from './cell';
import { Ship } from './ship';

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
});
