import type { FC } from 'react';

import { LoginForm } from '@/features/login';
import { Button } from '@/shared/ui';
import { useState } from 'react';

import { LocalBattleGame } from './LocalBattleGame';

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
    return <LocalBattleGame players={players} onBack={onBack} />;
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
