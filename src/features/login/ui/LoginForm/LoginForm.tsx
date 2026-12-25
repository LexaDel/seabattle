import type { FC, JSX } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Card, Typography } from '@/shared/ui';
import { useState } from 'react';

import { Form } from '../Form';
import { List } from '../List';

import './LoginForm.scss';

interface LoginFormProps {
  onLogin: (state: boolean, players: string[]) => void;
}

export const LoginForm: FC<LoginFormProps> = ({ onLogin }) => {
  const t = useTranslation();
  const [countPlayers, setCountPlayers] = useState(1);

  const renderPlayerNameForms = (count: number): JSX.Element[] => {
    return Array.from({ length: count }, (_, index) => {
      const playerNumber = index + 1;
      const title = t('game.local.playerNamePrompt', { n: playerNumber });
      const id = `player-${playerNumber}`;

      return <Form title={title} id={id} key={playerNumber} />;
    });
  };

  const handleCountPlayerChange = (count: number) => {
    setCountPlayers(count);
  };

  const handleStartGame = () => {
    const players = Array.from({ length: countPlayers }, (_, index) => {
      const id = `player-${index + 1}`;
      const input = document.getElementById(id) as HTMLInputElement | null;

      return input?.value || id;
    });
    onLogin(true, players);
  };

  return (
    <Card className="login-container">
      <div className="login-list-container">
        <Typography as="div" variant="small" weight="semibold" className="login-list-title">
          {t('game.local.selectPlayersCount')}
        </Typography>
        <List value={countPlayers} onCountPlayerChange={handleCountPlayerChange} />
      </div>
      <div className="login-form-container">{renderPlayerNameForms(countPlayers)}</div>
      <div className="login-start-container">
        <Button variant="primary" block onClick={handleStartGame}>
          {t('game.local.startGame')}
        </Button>
      </div>
    </Card>
  );
};
