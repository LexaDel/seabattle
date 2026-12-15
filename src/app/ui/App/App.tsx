import * as React from 'react';
import { useState } from 'react';

import { GAME_MODE } from '../../../entities/game';
import { LoginForm } from '../../../features/login';
import { BattleShip } from '../../../widgets/battleship';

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
