import type { FC } from 'react';

import { LoginForm } from '@/features/login';
import { Button } from '@/shared/ui';
import { BattleShip } from '@/widgets/battleship';
import { GAME_MODE } from '@seabattle/game-core';
import { useState } from 'react';

import { useLocalBattleShip } from '../../model/useLocalBattleShip';

import './LocalGameScreen.scss';

interface LocalGameScreenProps {
  onBack: () => void;
}

interface LocalBattleGameProps {
  players: string[];
}

const LocalBattleGame: FC<LocalBattleGameProps> = ({ players }) => {
  const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;
  const { gameView, onShot } = useLocalBattleShip(players, gameMode);

  return <BattleShip gameView={gameView} onShot={onShot} />;
};

export const LocalGameScreen: FC<LocalGameScreenProps> = ({ onBack }) => {
  const [players, setPlayers] = useState<string[] | null>(null);

  const handleLogin = (_state: boolean, nextPlayers: string[]) => {
    setPlayers(nextPlayers);
  };

  if (players !== null) {
    return <LocalBattleGame players={players} />;
  }

  return (
    <div className="local-game">
      <Button size="small" onClick={onBack}>
        ← На главную
      </Button>
      <LoginForm onLogin={handleLogin} />
    </div>
  );
};
