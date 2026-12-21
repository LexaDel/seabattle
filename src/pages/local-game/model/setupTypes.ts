export const LOCAL_GAME_SETUP_STEP = {
  MODE: 'mode',
  PLAYERS: 'players',
  DIFFICULTY: 'difficulty',
  PLACEMENT: 'placement',
  HANDOFF: 'handoff',
  BATTLE: 'battle',
} as const;

export type LocalGameSetupStep = (typeof LOCAL_GAME_SETUP_STEP)[keyof typeof LOCAL_GAME_SETUP_STEP];

export const LOCAL_GAME_SETUP_STEPS_ORDER = [
  LOCAL_GAME_SETUP_STEP.MODE,
  LOCAL_GAME_SETUP_STEP.PLAYERS,
  LOCAL_GAME_SETUP_STEP.DIFFICULTY,
  LOCAL_GAME_SETUP_STEP.PLACEMENT,
  LOCAL_GAME_SETUP_STEP.HANDOFF,
  LOCAL_GAME_SETUP_STEP.BATTLE,
] as const;

export const LOCAL_GAME_MODE = {
  VS_COMPUTER: 'vs_computer',
  HOT_SEAT: 'hot_seat',
  ONLINE: 'online',
} as const;

export type LocalGameMode = (typeof LOCAL_GAME_MODE)[keyof typeof LOCAL_GAME_MODE];

export const AI_DIFFICULTY = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
} as const;

export type AiDifficulty = (typeof AI_DIFFICULTY)[keyof typeof AI_DIFFICULTY];
