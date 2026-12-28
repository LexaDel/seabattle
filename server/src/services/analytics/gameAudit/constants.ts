import type { LegacyGameCategory, LegacyGameStatus } from './model.js';

export const LEGACY_GAME_STATUSES: readonly LegacyGameStatus[] = ['PENDING', 'IN_PROGRESS', 'FINISHED', 'FORFEITED'];

export const LEGACY_GAME_CATEGORIES: readonly LegacyGameCategory[] = [
  'eligible',
  'skip-unfinished',
  'skip-incomplete',
  'conflict',
];
