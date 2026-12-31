export const enum CELL_STATE {
  MISS = 'miss',
  HIT = 'hit',
  SHIP = 'ship',
  EMPTY = 'empty',
}

export interface Coordinate {
  x: number;
  y: number;
}

export interface Cell extends Coordinate {
  state: CELL_STATE;
  ship: number;
  highlight: boolean;
  auto?: boolean;
}
