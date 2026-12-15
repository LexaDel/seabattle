import type { Coordinate } from '../../cell';
import type { RowModel } from '../../field';
import type { IShip } from '../../ship';

export interface Player {
  [name: string]: PlayerInfo;
}

export interface PlayerInfo {
  name: string;
  kills: number;
  misses: number;
  field: RowModel[];
  history: History;
  ships: Map<number, IShip>;
  isPC: boolean;
}

export interface History {
  steps: Coordinate[];
}
