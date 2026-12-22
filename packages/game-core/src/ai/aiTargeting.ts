import type { Coordinate } from '../cell/cell';
import type { Row } from '../field/field.types';
import type { PlayerInfo } from '../player/player';
import type { AiState } from './aiState';

import { checkCoordinate } from '../field/checkCoordinate';
import { ORIENTATION } from '../field/field.constants';

export function resolveTargetedCoordinate(
  { field, ships }: PlayerInfo,
  aiState: AiState,
  coordinate: Coordinate,
): Coordinate {
  const { x, y } = coordinate;
  const ship = ships.get(field[x].cells[y].ship);

  if (!ship) {
    return coordinate;
  }

  const health = ship.getHealth();

  if (health === 1) {
    resetAiState(aiState);
    return coordinate;
  }

  if (health > 1) {
    if (!aiState.orientation) {
      const previousHit = aiState.hits[aiState.hits.length - 1];
      if (previousHit) {
        aiState.orientation = calculateOrientation(coordinate, previousHit);
      }
    }

    aiState.hits.push(coordinate);
    aiState.steps = [];
    addTentativeSteps(field, coordinate, aiState);
  }

  return coordinate;
}

export function addAdjacentSteps(field: Row[], { x, y }: Coordinate, steps: Coordinate[]): void {
  addStep(field, { x: x + 1, y }, steps);
  addStep(field, { x: x - 1, y }, steps);
  addStep(field, { x, y: y + 1 }, steps);
  addStep(field, { x, y: y - 1 }, steps);
}

function addTentativeSteps(field: Row[], coordinate: Coordinate, aiState: AiState): void {
  const { orientation } = aiState;

  if (!orientation) {
    addAdjacentSteps(field, coordinate, aiState.steps);
    return;
  }

  if (orientation === ORIENTATION.HORIZONTAL) {
    const xs = aiState.hits.map((hit) => hit.x);
    addStep(field, { x: Math.max(...xs) + 1, y: coordinate.y }, aiState.steps);
    addStep(field, { x: Math.min(...xs) - 1, y: coordinate.y }, aiState.steps);
    return;
  }

  const ys = aiState.hits.map((hit) => hit.y);
  addStep(field, { x: coordinate.x, y: Math.max(...ys) + 1 }, aiState.steps);
  addStep(field, { x: coordinate.x, y: Math.min(...ys) - 1 }, aiState.steps);
}

function addStep(field: Row[], coordinate: Coordinate, steps: Coordinate[]): void {
  if (checkCoordinate(field, coordinate)) {
    steps.push(coordinate);
  }
}

function resetAiState(aiState: AiState): void {
  aiState.steps = [];
  aiState.hits = [];
  aiState.orientation = undefined;
}

function calculateOrientation(firstCoordinate: Coordinate, secondCoordinate: Coordinate): ORIENTATION | undefined {
  if (firstCoordinate.x !== secondCoordinate.x) return ORIENTATION.HORIZONTAL;
  if (firstCoordinate.y !== secondCoordinate.y) return ORIENTATION.VERTICAL;

  return;
}
