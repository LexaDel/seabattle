import type { Coordinate } from './cell';
import type { Row } from './field';
import type { PlayerInfo } from './player';
import type { RandomFn } from './random';

import { CELL_STATE } from './cell';
import { checkCoordinate, ORIENTATION, SIZE_FIELD } from './field';
import { random } from './random';

export const AI_DIFFICULTY = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
} as const;

export type AiDifficulty = (typeof AI_DIFFICULTY)[keyof typeof AI_DIFFICULTY];

export interface AiState {
  steps: Coordinate[];
  hits: Coordinate[];
  orientation?: ORIENTATION;
  difficulty: AiDifficulty;
}

export function createAiState(difficulty: AiDifficulty = AI_DIFFICULTY.MEDIUM): AiState {
  return {
    steps: [],
    hits: [],
    difficulty,
  };
}

/**
 * Returns the next cell for the computer to shoot at.
 * Uses queued target steps while finishing off a ship, otherwise picks a random empty cell.
 */
export function calculateCoordinate(playerInfo: PlayerInfo, aiState: AiState, rng: RandomFn = random): Coordinate {
  const nextStep = aiState.steps.pop();
  if (nextStep) {
    return resolveTargetedCoordinate(playerInfo, aiState, nextStep);
  }

  return pickRandomCoordinate(playerInfo, aiState, rng);
}

function pickRandomCoordinate({ field, ships }: PlayerInfo, aiState: AiState, rng: RandomFn): Coordinate {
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

function resolveTargetedCoordinate({ field, ships }: PlayerInfo, aiState: AiState, coordinate: Coordinate): Coordinate {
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

function addAdjacentSteps(field: Row[], { x, y }: Coordinate, steps: Coordinate[]): void {
  addStep(field, { x: x + 1, y }, steps);
  addStep(field, { x: x - 1, y }, steps);
  addStep(field, { x, y: y + 1 }, steps);
  addStep(field, { x, y: y - 1 }, steps);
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
