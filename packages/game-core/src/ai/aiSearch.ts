import type { Coordinate } from '../cell/cell';
import type { Row } from '../field/field.types';
import type { PlayerInfo } from '../player/player';
import type { RandomFn } from '../random/random';
import type { AiState } from './aiState';

import { CELL_STATE } from '../cell/cell';
import { SIZE_FIELD } from '../field/field.constants';
import { random } from '../random/random';
import { AI_DIFFICULTY } from './aiState';
import { addAdjacentSteps } from './aiTargeting';

export function pickSearchCoordinate(playerInfo: PlayerInfo, aiState: AiState, rng: RandomFn = random): Coordinate {
  if (aiState.difficulty === AI_DIFFICULTY.EASY) {
    return pickRandomFromCandidates(getEmptyCoordinates(playerInfo.field), rng);
  }

  if (aiState.difficulty === AI_DIFFICULTY.HARD) {
    return pickParityCoordinate(playerInfo, aiState, rng);
  }

  return pickMediumCoordinate(playerInfo, aiState, rng);
}

function pickMediumCoordinate({ field, ships }: PlayerInfo, aiState: AiState, rng: RandomFn): Coordinate {
  let x = rng(SIZE_FIELD);
  let y = rng(SIZE_FIELD);
  while (field[x].cells[y].state !== CELL_STATE.EMPTY) {
    x = rng(SIZE_FIELD);
    y = rng(SIZE_FIELD);
  }

  const coordinate = { x, y };
  const ship = ships.get(field[x].cells[y].ship);
  if (ship && ship.getHealth() > 1) {
    aiState.hits.push(coordinate);
    addAdjacentSteps(field, coordinate, aiState.steps);
  }

  return coordinate;
}

function pickParityCoordinate(playerInfo: PlayerInfo, aiState: AiState, rng: RandomFn): Coordinate {
  const { field, ships } = playerInfo;
  const emptyCoordinates = getEmptyCoordinates(field);
  const parity = getSmallestRemainingShipSize(ships);
  const parityCoordinates =
    parity > 1 ? emptyCoordinates.filter(({ x, y }) => (x + y) % parity === 0) : emptyCoordinates;
  const candidates = parityCoordinates.length > 0 ? parityCoordinates : emptyCoordinates;
  const coordinate = pickRandomFromCandidates(candidates, rng);

  const ship = ships.get(field[coordinate.x].cells[coordinate.y].ship);
  if (ship && ship.getHealth() > 1) {
    aiState.hits.push(coordinate);
    addAdjacentSteps(field, coordinate, aiState.steps);
  }

  return coordinate;
}

function getEmptyCoordinates(field: Row[]): Coordinate[] {
  const coordinates: Coordinate[] = [];

  for (let x = 0; x < SIZE_FIELD; x++) {
    for (let y = 0; y < SIZE_FIELD; y++) {
      if (field[x].cells[y].state === CELL_STATE.EMPTY) {
        coordinates.push({ x, y });
      }
    }
  }

  return coordinates;
}

function pickRandomFromCandidates(candidates: Coordinate[], rng: RandomFn): Coordinate {
  const index = Math.floor(rng(candidates.length));
  const safeIndex = Math.min(Math.max(index, 0), candidates.length - 1);
  return candidates[safeIndex];
}

function getSmallestRemainingShipSize(ships: PlayerInfo['ships']): number {
  let smallest = Number.POSITIVE_INFINITY;

  ships.forEach((ship) => {
    if (ship.getHealth() > 0) {
      smallest = Math.min(smallest, ship.getSize());
    }
  });

  return Number.isFinite(smallest) ? smallest : 1;
}
