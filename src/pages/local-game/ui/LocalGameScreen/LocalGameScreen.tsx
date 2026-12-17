import type { FC } from 'react';

import { GAME_MODE } from '@seabattle/game-core';
import { useState } from 'react';

import { LoginForm } from '../../../../features/login';
import { BattleShip } from '../../../../widgets/battleship';

import './LocalGameScreen.scss';

interface LocalGameScreenProps {
  onBack: () => void;
}

export const LocalGameScreen: FC<LocalGameScreenProps> = ({ onBack }) => {
  const [players, setPlayers] = useState<string[] | null>(null);

  const handleLogin = (_state: boolean, nextPlayers: string[]) => {
    setPlayers(nextPlayers);
  };

  if (players !== null) {
    const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;

    return <BattleShip players={players} gameMode={gameMode} />;
  }

  return (
    <div className="local-game">
      <button type="button" className="local-game-back" onClick={onBack}>
        ← На главную
      </button>
      <LoginForm onLogin={handleLogin} />
    </div>
  );
};
