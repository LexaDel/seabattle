import type { FC } from 'react';

import { type TurnIndicatorOwner } from '@/entities/game';

import { PlayerInfoBarItem, type PlayerInfoBarPlayer } from './PlayerInfoBarItem';

import './PlayerInfoBar.scss';

interface PlayerInfoBarProps {
  players: readonly PlayerInfoBarPlayer[];
  activePlayerId: string | null;
  turnOwner: TurnIndicatorOwner;
  onInfoClick: (playerId: string) => void;
}

export const PlayerInfoBar: FC<PlayerInfoBarProps> = ({ players, activePlayerId, turnOwner, onInfoClick }) => (
  <div className="battle-players-bar">
    {players.map((player) => (
      <PlayerInfoBarItem
        key={player.id}
        player={player}
        active={player.id === activePlayerId}
        turnOwner={turnOwner}
        onInfoClick={() => onInfoClick(player.id)}
      />
    ))}
  </div>
);
