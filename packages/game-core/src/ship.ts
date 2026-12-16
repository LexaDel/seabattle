export interface IShip {
  /** Get size ship. */
  getSize(): number;
  /** Get health ship. */
  getHealth(): number;
  /** Shot in the ship. */
  hit(): boolean;
}

export class Ship implements IShip {
  private size: number;
  private health: number;

  constructor(size: number, health = size) {
    this.size = size;
    this.health = health;
  }

  public getSize(): number {
    return this.size;
  }

  public getHealth(): number {
    return this.health;
  }

  /**
   * Ship shot and check death hit or not.
   * @return boolean
   */
  public hit(): boolean {
    this.health--;
    return this.health === 0;
  }
}

export const listOfShip = [
  {
    size: 1,
  },
  {
    size: 1,
  },
  {
    size: 1,
  },
  {
    size: 1,
  },
  {
    size: 2,
  },
  {
    size: 2,
  },
  {
    size: 2,
  },
  {
    size: 3,
  },
  {
    size: 3,
  },
  {
    size: 4,
  },
];

export function createShips(listOfShips: { size: number }[]): Map<number, IShip> {
  const ships: Map<number, IShip> = new Map<number, IShip>();
  listOfShips.forEach((item, index: number) => {
    const ship = new Ship(item.size);
    ships.set(index, ship);
  });
  return ships;
}
