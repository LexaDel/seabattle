import type { Cell, Coordinate } from './cell';
import type { RandomFn } from './random';
import type { IShip } from './ship';

import { CELL_STATE } from './cell';
import { random } from './random';

export const SIZE_FIELD = 10;

export const enum ORIENTATION {
  VERTICAL = 'vertical',
  HORIZONTAL = 'horizontal',
}

export interface Row {
  x: number;
  cells: Cell[];
}

interface Place {
  x: number;
  y: number;
  orientation: ORIENTATION;
}

export function createField(size: number): Row[] {
  return Array.from({ length: size }, (_, x) => ({
    x,
    cells: Array.from({ length: size }, (_y, y) => createCell({ x, y })),
  }));
}

export function fillRandom(field: Row[], ships: Map<number, IShip>, rng: RandomFn = random) {
  ships.forEach((ship: IShip, key: number) => {
    const size = ship.getSize();
    const places = getPlaces(field, size);
    if (places.length) {
      const placeIndex = rng(places.length);
      placeTo(field, key, size, shuffle(places, rng)[placeIndex]);
    }
  });
}

function getPlaces(field: Row[], size: number): Place[] {
  const places: Place[] = [];
  field.forEach((row: Row) => {
    row.cells.forEach((cell: Cell) => {
      const { x, y } = cell;
      if (x + size <= field.length) {
        let i = x;
        for (; i < x + size; i++) {
          if (isShipAround(field, i, y)) {
            break;
          }
          if (i === x + size - 1) {
            places.push({ x, y, orientation: ORIENTATION.HORIZONTAL });
          }
        }
      }

      if (y + size <= field[x].cells.length) {
        let j = y;
        for (; j < y + size; j++) {
          if (isShipAround(field, x, j)) {
            break;
          }
          if (j === y + size - 1) {
            places.push({ x, y, orientation: ORIENTATION.VERTICAL });
          }
        }
      }
    });
  });
  return places;
}

function isShipAround(field: Row[], x: number, y: number): boolean {
  const minX = Math.max(x - 1, 0);
  const minY = Math.max(y - 1, 0);
  const maxX = Math.min(x + 1, field.length - 1);
  const maxY = Math.min(y + 1, field[0].cells.length - 1);

  return (
    field[x].cells[y].ship !== -1 ||
    field[minX].cells[y].ship !== -1 ||
    field[x].cells[minY].ship !== -1 ||
    field[maxX].cells[y].ship !== -1 ||
    field[x].cells[maxY].ship !== -1 ||
    field[minX].cells[minY].ship !== -1 ||
    field[maxX].cells[minY].ship !== -1 ||
    field[minX].cells[maxY].ship !== -1 ||
    field[maxX].cells[maxY].ship !== -1
  );
}

function createCell({ x = 0, y = 0, state = CELL_STATE.EMPTY, ship = -1, highlight = false } = {}): Cell {
  return { x, y, state, ship, highlight };
}

function shuffle<T>(array: T[], rng: RandomFn): T[] {
  let counter = array.length;

  while (counter > 0) {
    const index = rng(counter);

    counter--;

    const temp = array[counter];
    array[counter] = array[index];
    array[index] = temp;
  }

  return array;
}

function placeTo(field: Row[], ship: number, shipSize: number, place: Place): void {
  const { x, y, orientation } = place;
  if (orientation === ORIENTATION.HORIZONTAL) {
    for (let i = x; i < x + shipSize; i++) {
      field[i].cells[y].ship = ship;
    }
  }
  if (orientation === ORIENTATION.VERTICAL) {
    for (let j = y; j < y + shipSize; j++) {
      field[x].cells[j].ship = ship;
    }
  }
}

export function checkCoordinate(field: Row[], coordinate: Coordinate) {
  const { x, y } = coordinate;
  if (x > SIZE_FIELD - 1 || y > SIZE_FIELD - 1 || x < 0 || y < 0) {
    return false;
  }

  return field[x].cells[y].state === CELL_STATE.EMPTY;
}
