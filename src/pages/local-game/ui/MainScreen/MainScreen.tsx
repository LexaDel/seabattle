import type { AiDifficulty, PreparedPlacement } from '@seabattle/game-core';
import type { FC } from 'react';

import { APP_PATHS } from '@/app/router';
import { useAuth } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { PageHeader } from '@/shared/ui';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import type { LocalGameMode } from '../../model';

import { LOCAL_GAME_MODE } from '../../model';
import { LocalGameSetup } from '../LocalGameSetup';
import { LocalBattleGame } from './LocalBattleGame';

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

function getDefaultPlayers(
  mode: LocalGameMode,
  t: (key: string, values?: Record<string, string | number>) => string,
): string[] {
  return mode === LOCAL_GAME_MODE.HOT_SEAT
    ? [t('game.placement.playerN', { n: 1 }), t('game.placement.playerN', { n: 2 })]
    : [t('game.placement.playerN', { n: 1 })];
}

function getInitialPlayers(
  mode: LocalGameMode,
  t: (key: string, values?: Record<string, string | number>) => string,
  displayName?: string | null,
): string[] {
  const defaults = getDefaultPlayers(mode, t);
  const profileName = displayName?.trim();

  if (!profileName) {
    return defaults;
  }

  return [profileName, ...defaults.slice(1)];
}

function normalizePlayers(
  players: string[],
  mode: LocalGameMode,
  t: (key: string, values?: Record<string, string | number>) => string,
): string[] {
  const defaults = getDefaultPlayers(mode, t);

  return defaults.map((fallback, index) => {
    const value = players[index]?.trim();
    return value ? value : fallback;
  });
}

export const MainScreen: FC<MainScreenProps> = ({ onBack }) => {
  const t = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const state = (location.state as LocalGameLocationState | undefined) ?? {};
  const [battleConfig, setBattleConfig] = useState<BattleConfig | null>(null);
  const [players, setPlayers] = useState<string[]>(() =>
    state.mode ? getInitialPlayers(state.mode, t, user?.displayName) : [],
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
        onStartBattle={(difficulty, placements) =>
          setBattleConfig({ players: normalizePlayers(players, state.mode!, t), difficulty, placements })
        }
      />
    </div>
  );
};
