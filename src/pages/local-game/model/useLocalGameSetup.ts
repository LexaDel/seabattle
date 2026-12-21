import { useState } from 'react';

import { getLocalGameSetupSteps } from './getLocalGameSetupSteps';
import { LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from './setupTypes';
import type { AiDifficulty, LocalGameMode, LocalGameSetupStep } from './setupTypes';

interface UseLocalGameSetupOptions {
  onOnlineLobby: () => void;
  onExit: () => void;
}

export function useLocalGameSetup({ onOnlineLobby, onExit }: UseLocalGameSetupOptions) {
  const [step, setStep] = useState<LocalGameSetupStep>(LOCAL_GAME_SETUP_STEP.MODE);
  const [mode, setMode] = useState<LocalGameMode | null>(null);
  const [playerNames, setPlayerNames] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<AiDifficulty | null>(null);

  const selectMode = (nextMode: LocalGameMode) => {
    setMode(nextMode);

    if (nextMode === LOCAL_GAME_MODE.ONLINE) {
      onOnlineLobby();
      return;
    }

    setStep(LOCAL_GAME_SETUP_STEP.PLAYERS);
  };

  const selectPlayers = (names: string[]) => {
    setPlayerNames(names);

    if (mode === LOCAL_GAME_MODE.HOT_SEAT) {
      setStep(LOCAL_GAME_SETUP_STEP.PLACEMENT);
      return;
    }

    setStep(LOCAL_GAME_SETUP_STEP.DIFFICULTY);
  };

  const selectDifficulty = (nextDifficulty: AiDifficulty) => {
    setDifficulty(nextDifficulty);
    setStep(LOCAL_GAME_SETUP_STEP.PLACEMENT);
  };

  const goBack = () => {
    if (step === LOCAL_GAME_SETUP_STEP.MODE || mode === null) {
      onExit();
      return;
    }

    const steps = getLocalGameSetupSteps(mode);
    const currentIndex = steps.indexOf(step);
    const previousStep = currentIndex > 0 ? steps[currentIndex - 1] : undefined;

    if (!previousStep || previousStep === LOCAL_GAME_SETUP_STEP.MODE) {
      setStep(LOCAL_GAME_SETUP_STEP.MODE);
      return;
    }

    setStep(previousStep);
  };

  return {
    difficulty,
    goBack,
    mode,
    playerNames,
    selectDifficulty,
    selectMode,
    selectPlayers,
    step,
  };
}
