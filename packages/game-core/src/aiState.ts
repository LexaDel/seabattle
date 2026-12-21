import type { Coordinate } from './cell';
import type { ORIENTATION } from './field';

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
