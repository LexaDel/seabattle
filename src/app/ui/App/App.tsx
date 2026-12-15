import type { FC } from 'react';

import * as React from 'react';
import { useState } from 'react';

import { GAME_MODE } from '../../../entities/game';
import { LoginForm } from '../../../features/login';
import { BattleShip } from '../../../widgets/battleship';

interface AppState {
  isLogin: boolean;
  players: string[];
}

const initialState: AppState = {
  isLogin: false,
  players: [],
};

export const App: FC = () => {
  const [{ isLogin, players }, setAppState] = useState<AppState>(initialState);

  const handleLogin = (loggedIn: boolean, newPlayers: string[]) => {
    setAppState({ isLogin: loggedIn, players: newPlayers });
  };

  if (!isLogin) {
    return <LoginForm onLogin={handleLogin} />;
  }

  const gameMode = players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER;

  return <BattleShip players={players} gameMode={gameMode} />;
};
