import type { IShip } from '../model/types';

import { Ship } from '../model/Ship';

export function createShips(listOfShips: { size: number }[]): Map<number, IShip> {
  const ships: Map<number, IShip> = new Map<number, IShip>();
  listOfShips.forEach((item, index: number) => {
    const ship = new Ship(item.size);
    ships.set(index, ship);
  });
  return ships;
}
