import type { StreakView } from './model.js';

export function computeStreaks(results: Array<'win' | 'loss'>): {
  currentStreak: StreakView | null;
  bestStreak: StreakView | null;
} {
  const first = results[0];

  if (!first) {
    return { currentStreak: null, bestStreak: null };
  }

  let currentResult = first;
  let currentLength = 1;
  let bestResult: 'win' | 'loss' = first;
  let bestLength = 1;

  for (let index = 1; index < results.length; index += 1) {
    if (results[index] === currentResult) {
      currentLength += 1;
    } else {
      currentResult = results[index];
      currentLength = 1;
    }

    if (currentLength > bestLength) {
      bestResult = currentResult;
      bestLength = currentLength;
    }
  }

  return {
    currentStreak: { result: currentResult, length: currentLength },
    bestStreak: { result: bestResult, length: bestLength },
  };
}
