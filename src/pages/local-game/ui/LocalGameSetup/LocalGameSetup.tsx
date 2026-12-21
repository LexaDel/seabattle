import type { FC } from 'react';

import { useEffect } from 'react';

import type { AiDifficulty } from '../../model';
import { LOCAL_GAME_SETUP_STEP } from '../../model';
import type { LocalGameMode } from '../../model';
import { useLocalGameSetup } from '../../model/useLocalGameSetup';

import { DifficultySelect } from '../DifficultySelect';
import { PlacementScreen } from '../PlacementScreen';

interface LocalGameSetupProps {
  initialMode: LocalGameMode;
  players: string[];
  onPlayersChange: (players: string[]) => void;
  onStartBattle: (difficulty?: AiDifficulty) => void;
}

export const LocalGameSetup: FC<LocalGameSetupProps> = ({ initialMode, players, onPlayersChange, onStartBattle }) => {
  const setup = useLocalGameSetup({
    initialMode,
    onOnlineLobby: () => {},
    onExit: () => {},
  });

  useEffect(() => {
    if (setup.step === LOCAL_GAME_SETUP_STEP.BATTLE) {
      onStartBattle(setup.difficulty ?? undefined);
    }
  }, [setup.step, setup.difficulty, onStartBattle]);

  const handleSelectDifficulty = (difficulty: AiDifficulty) => {
    setup.selectDifficulty(difficulty);
  };

  const handlePlacementReady = () => {
    setup.completeSetup();
  };

  if (setup.step === LOCAL_GAME_SETUP_STEP.DIFFICULTY) {
    return <DifficultySelect onSelect={handleSelectDifficulty} />;
  }

  if (setup.step === LOCAL_GAME_SETUP_STEP.PLACEMENT) {
    return (
      <PlacementScreen
        players={players}
        onPlayersChange={onPlayersChange}
        onReady={handlePlacementReady}
      />
    );
  }

  return null;
};
