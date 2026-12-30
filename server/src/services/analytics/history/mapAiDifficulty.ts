import type { AiDifficultyView } from './model.js';

export function mapAiDifficulty(value: string | null): AiDifficultyView | null {
  if (value === 'easy' || value === 'medium' || value === 'hard') {
    return value;
  }

  return null;
}
