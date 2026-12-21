import type { FC } from 'react';

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { APP_PATHS } from '@/app/router';
import { Button, PageHeader } from '@/shared/ui';
import type { AiDifficulty } from '@seabattle/game-core';

import { LOCAL_GAME_MODE } from '../../model';
import type { LocalGameMode } from '../../model';
import { LocalBattleGame } from './LocalBattleGame';
import { LocalGameSetup } from '../LocalGameSetup';

interface MainScreenProps {
  onBack: () => void;
}

interface BattleConfig {
  players: string[];
  difficulty?: AiDifficulty;
}

interface LocalGameLocationState {
  mode?: LocalGameMode;
}

function getDefaultPlayers(mode: LocalGameMode): string[] {
  return mode === LOCAL_GAME_MODE.HOT_SEAT ? ['Player 1', 'Player 2'] : ['Player 1'];
}

function normalizePlayers(players: string[], mode: LocalGameMode): string[] {
  const defaults = getDefaultPlayers(mode);

  return defaults.map((fallback, index) => {
    const value = players[index]?.trim();
    return value ? value : fallback;
  });
}

export const MainScreen: FC<MainScreenProps> = ({ onBack }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocalGameLocationState | undefined) ?? {};
  const [battleConfig, setBattleConfig] = useState<BattleConfig | null>(null);
  const [players, setPlayers] = useState<string[]>(() =>
    state.mode ? getDefaultPlayers(state.mode) : [],
  );

  useEffect(() => {
    if (state.mode === undefined) {
      navigate(APP_PATHS.home, { replace: true });
    }
  }, [navigate, state.mode]);

  if (battleConfig !== null) {
    return (
      <LocalBattleGame
        key={battleConfig.players.join('\0')}
        players={battleConfig.players}
        difficulty={battleConfig.difficulty}
        onBack={onBack}
      />
    );
  }

  if (state.mode === undefined) {
    return null;
  }

  return (
    <div className="local-game">
      <PageHeader
        title="Локальная игра"
        actions={
          <Button variant="secondary" size="small" onClick={() => navigate(APP_PATHS.home, { replace: true })}>
            ← На главную
          </Button>
        }
      />
      <LocalGameSetup
        initialMode={state.mode}
        players={players}
        onPlayersChange={setPlayers}
        onStartBattle={(difficulty) =>
          setBattleConfig({ players: normalizePlayers(players, state.mode!), difficulty })
        }
      />
    </div>
  );
};
