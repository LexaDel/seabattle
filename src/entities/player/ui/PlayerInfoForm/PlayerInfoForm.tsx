import type { PlayerFleetView } from '@/entities/ship';
import type { FC } from 'react';

import { TurnIndicator } from '@/entities/game';
import { ShipTray } from '@/entities/ship';
import { useTranslation } from '@/shared/i18n';
import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import { PlayerStatsTable } from '../PlayerStatsTable';

import './PlayerInfoForm.scss';

export interface PlayerInfoView {
  name: string;
  kills: number;
  misses: number;
  isPC?: boolean;
  fleet?: PlayerFleetView;
  hits?: number;
  accuracy?: number | null;
}

interface PlayerInfoProps {
  active: boolean;
  player: PlayerInfoView;
  position: string;
}

export const PlayerInfoForm: FC<PlayerInfoProps> = ({ active, player, position }) => {
  const t = useTranslation();
  const className = clsx('player-info-container', active && 'active', position);
  const playerNameCls = clsx('player-name', player.isPC && 'computer');

  return (
    <div className={className}>
      <div className={playerNameCls}>
        <span className="player-name__turn" aria-hidden="true">
          {active && <TurnIndicator owner="player" variant="dot" />}
        </span>
        <Typography as="span" variant="h2" color="inherit">
          {player.name}
        </Typography>
      </div>
      {player.hits !== undefined && (
        <PlayerStatsTable name={player.name} hits={player.hits} misses={player.misses} accuracy={player.accuracy} />
      )}
      {player.fleet !== undefined && (
        <ShipTray
          fleet={player.fleet}
          className="player-ships"
          ariaLabel={t('game.battle.playerShipsAria', { name: player.name })}
        />
      )}
    </div>
  );
};
