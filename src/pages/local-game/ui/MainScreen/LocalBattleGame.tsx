import type { AiDifficulty } from '@seabattle/game-core';
import type { FC } from 'react';

import { BattleShip } from '@/widgets/battleship';
import { GAME_MODE } from '@seabattle/game-core';

import { useLocalBattleShip } from '../../model/useLocalBattleShip';

interface LocalBattleGameProps {
  players: string[];
  difficulty?: AiDifficulty;
  onBack: () => void;
}

export const LocalBattleGame: FC<LocalBattleGameProps> = ({ players, difficulty, onBack }) => {
  const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;
  const { gameView, onShot } = useLocalBattleShip(players, gameMode, difficulty);

  return <BattleShip gameView={gameView} onShot={onShot} onBack={onBack} />;
};
