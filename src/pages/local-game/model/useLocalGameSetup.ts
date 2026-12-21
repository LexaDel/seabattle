import { useState } from 'react';

import { LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from './setupTypes';
import type { LocalGameMode, LocalGameSetupStep } from './setupTypes';

interface UseLocalGameSetupOptions {
  onOnlineLobby: () => void;
}

export function useLocalGameSetup({ onOnlineLobby }: UseLocalGameSetupOptions) {
  const [step, setStep] = useState<LocalGameSetupStep>(LOCAL_GAME_SETUP_STEP.MODE);
  const [mode, setMode] = useState<LocalGameMode | null>(null);

  const selectMode = (nextMode: LocalGameMode) => {
    setMode(nextMode);

    if (nextMode === LOCAL_GAME_MODE.ONLINE) {
      onOnlineLobby();
      return;
    }

    setStep(LOCAL_GAME_SETUP_STEP.PLAYERS);
  };

  return {
    mode,
    selectMode,
    step,
  };
}
