import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makePlayerInfo } from '../../../test/factories';
import { CELL_STATE } from '../../cell';
import { Ship } from '../../ship';

async function loadCalculateCoordinate() {
  const { calculateCoordinate } = await import('./calculateCoordinate');

  return calculateCoordinate;
}

describe('calculateCoordinate', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('returns a random empty coordinate', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const calculateCoordinate = await loadCalculateCoordinate();

    expect(calculateCoordinate(makePlayerInfo())).toEqual({ x: 0, y: 0 });
    expect(randomSpy).toHaveBeenCalledTimes(2);
  });

  it('skips cells that are not empty', async () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.1)
      .mockReturnValueOnce(0.1);
    const calculateCoordinate = await loadCalculateCoordinate();
    const player = makePlayerInfo();
    player.field[0].cells[0].state = CELL_STATE.HIT;

    expect(calculateCoordinate(player)).toEqual({ x: 1, y: 1 });
  });

  it('starts a tentative search after hitting a multi-deck ship', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const calculateCoordinate = await loadCalculateCoordinate();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;

    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 1 });
    expect(randomSpy).toHaveBeenCalledTimes(2);
  });

  it('does not start a tentative search after hitting a one-deck ship', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const calculateCoordinate = await loadCalculateCoordinate();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(1));
    player.field[0].cells[0].ship = 0;

    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 0 });
    expect(randomSpy).toHaveBeenCalledTimes(4);
  });

  it('continues along the detected ship orientation', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const calculateCoordinate = await loadCalculateCoordinate();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;
    player.field[0].cells[1].ship = 0;
    player.field[0].cells[2].ship = 0;

    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 1 });
    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 2 });
  });

  it('continues along a horizontal ship', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const calculateCoordinate = await loadCalculateCoordinate();
    const player = makePlayerInfo();
    player.ships.set(0, new Ship(3));
    player.field[0].cells[0].ship = 0;
    player.field[1].cells[0].ship = 0;
    player.field[2].cells[0].ship = 0;
    player.field[0].cells[1].state = CELL_STATE.HIT;

    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 0 });
    expect(calculateCoordinate(player)).toEqual({ x: 1, y: 0 });
    expect(calculateCoordinate(player)).toEqual({ x: 2, y: 0 });
  });

  it('resets tentative state after the ship is destroyed', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const calculateCoordinate = await loadCalculateCoordinate();
    const player = makePlayerInfo();
    const ship = new Ship(2);
    player.ships.set(0, ship);
    player.field[0].cells[0].ship = 0;
    player.field[0].cells[1].ship = 0;

    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 0 });

    ship.hit();

    expect(calculateCoordinate(player)).toEqual({ x: 0, y: 1 });

    randomSpy.mockReturnValue(0.5);

    expect(calculateCoordinate(player)).toEqual({ x: 5, y: 5 });
  });
});
