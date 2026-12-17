import type { FC, JSX } from 'react';

import { useState } from 'react';
import { Button } from '@/shared/ui/Button';

import { Form } from '../Form';
import { List } from '../List';

import './LoginForm.scss';

interface LoginFormProps {
  onLogin: (state: boolean, players: string[]) => void;
}

function renderPlayerNameForms(countPlayers: number): JSX.Element[] {
  return Array.from({ length: countPlayers }, (_, index) => {
    const playerNumber = index + 1;
    const title = `Введите имя игрока ${playerNumber}`;
    const id = `player-${playerNumber}`;

    return <Form title={title} id={id} key={playerNumber} />;
  });
}

export const LoginForm: FC<LoginFormProps> = ({ onLogin }) => {
  const [countPlayers, setCountPlayers] = useState(1);

  const handleCountPlayerChange = (count: number) => {
    setCountPlayers(count);
  };

  const handleStartGame = () => {
    const players = Array.from({ length: countPlayers }, (_, index) => {
      const id = `player-${index + 1}`;
      const input = document.getElementById(id) as HTMLInputElement;

      return input.value || id;
    });
    onLogin(true, players);
  };

  return (
    <div className="login-container">
      <div className="login-list-container">
        <div className="login-list-title">Выберите количество игроков</div>
        <List onCountPlayerChange={handleCountPlayerChange} />
      </div>
      <div className="login-form-container">{renderPlayerNameForms(countPlayers)}</div>
      <div className="login-start-container">
        <Button onClick={handleStartGame}>Начать игру</Button>
      </div>
    </div>
  );
};
