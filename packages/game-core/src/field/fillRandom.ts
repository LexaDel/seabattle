import type { RandomFn } from '../random/random';
import type { IShip } from '../ship/ship';
import type { Place, Row } from './field.types';

import { random } from '../random/random';
import { ORIENTATION } from './field.constants';
import { isShipAround } from './isShipAround';
import { placeTo } from './placeTo';

function getPlaces(field: Row[], size: number): Place[] {
  const places: Place[] = [];
  field.forEach((row: Row) => {
    row.cells.forEach((cell) => {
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
