import { useState } from 'react';

import { getLocalGameSetupSteps } from './getLocalGameSetupSteps';
import { LOCAL_GAME_MODE, LOCAL_GAME_SETUP_STEP } from './setupTypes';
import type { AiDifficulty, LocalGameMode, LocalGameSetupStep } from './setupTypes';

interface UseLocalGameSetupOptions {
  initialMode?: LocalGameMode;
  onOnlineLobby: () => void;
  onExit: () => void;
}

interface LocalGameSetupState {
  difficulty: AiDifficulty | null;
  mode: LocalGameMode | null;
  playerNames: string[];
  step: LocalGameSetupStep;
}

const INITIAL_SETUP_STATE: LocalGameSetupState = {
  difficulty: null,
  mode: null,
  playerNames: [],
  step: LOCAL_GAME_SETUP_STEP.MODE,
};

function createInitialSetupState(initialMode?: LocalGameMode): LocalGameSetupState {
  if (initialMode === undefined) {
    return INITIAL_SETUP_STATE;
  }

  if (initialMode === LOCAL_GAME_MODE.HOT_SEAT) {
    return {
      ...INITIAL_SETUP_STATE,
      mode: initialMode,
      step: LOCAL_GAME_SETUP_STEP.PLACEMENT,
    };
  }

  return {
    ...INITIAL_SETUP_STATE,
    mode: initialMode,
    step: LOCAL_GAME_SETUP_STEP.DIFFICULTY,
  };
}

export function useLocalGameSetup({ initialMode, onOnlineLobby, onExit }: UseLocalGameSetupOptions) {
  const [state, setState] = useState<LocalGameSetupState>(() => createInitialSetupState(initialMode));

  const selectMode = (nextMode: LocalGameMode) => {
    if (nextMode === LOCAL_GAME_MODE.ONLINE) {
      setState({
        ...INITIAL_SETUP_STATE,
        mode: nextMode,
      });
      onOnlineLobby();
      return;
    }

    setState({
      ...INITIAL_SETUP_STATE,
      mode: nextMode,
      step:
        nextMode === LOCAL_GAME_MODE.HOT_SEAT
          ? LOCAL_GAME_SETUP_STEP.PLACEMENT
          : LOCAL_GAME_SETUP_STEP.DIFFICULTY,
    });
  };

  const selectPlayers = (names: string[]) => {
    setState((previous) => ({
      ...previous,
      playerNames: names,
    }));
  };

  const selectDifficulty = (nextDifficulty: AiDifficulty) => {
    setState((previous) => ({
      ...previous,
      difficulty: nextDifficulty,
      step: LOCAL_GAME_SETUP_STEP.PLACEMENT,
    }));
  };

  const goBack = () => {
    if (state.step === LOCAL_GAME_SETUP_STEP.MODE || state.mode === null) {
      onExit();
      return;
    }

    const steps = getLocalGameSetupSteps(state.mode);
    const currentIndex = steps.indexOf(state.step);
    const previousStep = currentIndex > 0 ? steps[currentIndex - 1] : undefined;

    if (!previousStep || previousStep === LOCAL_GAME_SETUP_STEP.MODE) {
      setState((previous) => ({
        ...previous,
        step: LOCAL_GAME_SETUP_STEP.MODE,
      }));
      return;
    }

    setState((previous) => ({
      ...previous,
      step: previousStep,
    }));
  };

  const completeSetup = () => {
    setState((previous) => ({
      ...previous,
      step: LOCAL_GAME_SETUP_STEP.BATTLE,
    }));
  };

  const resetSetup = () => {
    setState(INITIAL_SETUP_STATE);
  };

  return {
    completeSetup,
    difficulty: state.difficulty,
    goBack,
    mode: state.mode,
    playerNames: state.playerNames,
    resetSetup,
    selectDifficulty,
    selectMode,
    selectPlayers,
    step: state.step,
  };
}
