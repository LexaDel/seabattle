import { LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from './setupTypes';
import type { LocalGameMode, LocalGameSetupStep } from './setupTypes';

export function getLocalGameSetupSteps(mode: LocalGameMode): LocalGameSetupStep[] {
  if (mode === LOCAL_GAME_MODE.ONLINE) {
    return [LOCAL_GAME_SETUP_STEP.MODE];
  }

  if (mode === LOCAL_GAME_MODE.HOT_SEAT) {
    return [
      LOCAL_GAME_SETUP_STEP.MODE,
      LOCAL_GAME_SETUP_STEP.PLAYERS,
      LOCAL_GAME_SETUP_STEP.PLACEMENT,
      LOCAL_GAME_SETUP_STEP.HANDOFF,
      LOCAL_GAME_SETUP_STEP.BATTLE,
    ];
  }

  return [
    LOCAL_GAME_SETUP_STEP.MODE,
    LOCAL_GAME_SETUP_STEP.PLAYERS,
    LOCAL_GAME_SETUP_STEP.DIFFICULTY,
    LOCAL_GAME_SETUP_STEP.PLACEMENT,
    LOCAL_GAME_SETUP_STEP.BATTLE,
  ];
}
