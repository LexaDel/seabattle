import type { Coordinate } from '../cell/cell';
import type { PlayerInfo } from '../player/player';
import type { RandomFn } from '../random/random';
import type { AiState } from './aiState';

import { checkCoordinate } from '../field/checkCoordinate';
import { random } from '../random/random';
import { pickSearchCoordinate } from './aiSearch';
import { resolveTargetedCoordinate } from './aiTargeting';

export { AI_DIFFICULTY, createAiState } from './aiState';
export type { AiDifficulty, AiState } from './aiState';

/**
 * Returns the next cell for the computer to shoot at.
 * Uses queued target steps while finishing off a ship, otherwise picks a cell based on difficulty.
 */
export function calculateCoordinate(playerInfo: PlayerInfo, aiState: AiState, rng: RandomFn = random): Coordinate {
  let nextStep = aiState.steps.pop();

  while (nextStep && !checkCoordinate(playerInfo.field, nextStep)) {
    nextStep = aiState.steps.pop();
  }

  if (nextStep) {
    return resolveTargetedCoordinate(playerInfo, aiState, nextStep);
  }

  return pickSearchCoordinate(playerInfo, aiState, rng);
}
