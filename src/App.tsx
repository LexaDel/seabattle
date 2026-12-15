import * as React from 'react';
import { useState } from 'react';

import { BattleShip } from './components/BattleShip';
import LoginForm from './components/LoginForm';
import { GAME_MODE } from './constants/Constants';

export default function App() {
  const [isLogin, setIsLogin] = useState(false);
  const [players, setPlayers] = useState<string[]>([]);

  const onLogin = (state: boolean, newPlayers: string[]) => {
    setIsLogin(state);
    setPlayers(newPlayers);
  };

  if (isLogin) {
    return (
      <BattleShip players={players} gameMode={players.length === 1 ? GAME_MODE.USER_VS_PC : GAME_MODE.USER_VS_USER} />
    );
  }

  return <LoginForm onLogin={onLogin} />;
}
