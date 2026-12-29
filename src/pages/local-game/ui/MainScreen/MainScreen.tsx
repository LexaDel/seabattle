import type { AiDifficulty, PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';

import { APP_PATHS } from '@/app/router';
import { useAuth } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { PageHeader } from '@/shared/ui';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import type { LocalGameMode } from '../../model';

import { LocalGameSetup } from '../LocalGameSetup';
import { LocalBattleGame } from './LocalBattleGame';
import { useLocalGamePlayers } from './useLocalGamePlayers';

interface MainScreenProps {
  onBack: () => void;
}

interface BattleConfig {
  players: string[];
  difficulty?: AiDifficulty;
  placements?: { player1?: PreparedPlacement; player2?: PreparedPlacement };
}

interface LocalGameLocationState {
  mode?: LocalGameMode;
}

export const MainScreen: FC<MainScreenProps> = ({ onBack }) => {
  const t = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const state = (location.state as LocalGameLocationState | undefined) ?? {};
  const { defaults, normalize } = useLocalGamePlayers(state.mode);
  const [battleConfig, setBattleConfig] = useState<BattleConfig | null>(null);
  const [players, setPlayers] = useState<string[]>(() => {
    const profileName = user?.displayName?.trim();
    return profileName ? [profileName, ...defaults.slice(1)] : defaults;
  });

  useEffect(() => {
    if (state.mode === undefined) {
      navigate(APP_PATHS.home, { replace: true });
    }
  }, [navigate, state.mode]);

  const handleStartBattle = (
    difficulty: AiDifficulty | undefined,
    placements: { player1?: PreparedPlacement; player2?: PreparedPlacement },
  ) => {
    setBattleConfig({ players: normalize(players), difficulty, placements });
  };

  if (battleConfig !== null) {
    return (
      <LocalBattleGame
        key={battleConfig.players.join('\0')}
        players={battleConfig.players}
        difficulty={battleConfig.difficulty}
        placements={battleConfig.placements}
        onBack={onBack}
      />
    );
  }

  if (state.mode === undefined) {
    return null;
  }

  return (
    <div className="local-game">
      <PageHeader title={t('game.local.title')} />
      <LocalGameSetup
        initialMode={state.mode}
        players={players}
        onPlayersChange={setPlayers}
        onStartBattle={handleStartBattle}
      />
    </div>
  );
};
