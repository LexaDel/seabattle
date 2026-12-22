import type { AiDifficulty, PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';

import { BattleShip } from '@/widgets/battleship';
import { GAME_MODE } from '@seabattle/game-core';

import { useLocalBattleShip } from '../../model/useLocalBattleShip';

interface LocalBattleGameProps {
  players: string[];
  difficulty?: AiDifficulty;
  placements?: { player1?: PreparedPlacement; player2?: PreparedPlacement };
  onBack: () => void;
}

export const LocalBattleGame: FC<LocalBattleGameProps> = ({ players, difficulty, placements, onBack }) => {
  const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;
  const { gameView, onShot } = useLocalBattleShip(players, gameMode, difficulty, placements);

  return <BattleShip gameView={gameView} onShot={onShot} onBack={onBack} />;
};
