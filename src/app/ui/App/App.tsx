import type { FC } from 'react';

import { useState } from 'react';

import { GAME_MODE } from '../../../entities/game';
import { LoginForm } from '../../../features/login';
import { BattleShip } from '../../../widgets/battleship';

interface AppState {
  isLoggedIn: boolean;
  players: string[];
}

const initialState: AppState = {
  isLoggedIn: false,
  players: [],
};

export const App: FC = () => {
  const [{ isLoggedIn, players }, setAppState] = useState<AppState>(initialState);

  const handleLogin = (loggedIn: boolean, newPlayers: string[]) => {
    setAppState({ isLoggedIn: loggedIn, players: newPlayers });
  };

  if (!isLoggedIn) {
    return <LoginForm onLogin={handleLogin} />;
  }

  const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;

  return <BattleShip players={players} gameMode={gameMode} />;
};
