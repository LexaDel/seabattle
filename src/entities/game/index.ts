export {
  calculateCoordinate,
  COMPUTER_NAME,
  createAiState,
  GAME_MODE,
  GAME_OVER,
  highlightRiskCells,
  ply,
  STATUS,
  STEP_TIME,
} from '@seabattle/game-core';
export type { AiState, PlyResult } from '@seabattle/game-core';

export { StatusBar, TurnIndicator } from './ui';
export type { StatusBarProps, TurnIndicatorOwner, TurnIndicatorProps, TurnIndicatorVariant } from './ui';
