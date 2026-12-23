import type { PreparedPlacement } from '@seabattle/game-core';
import type { RoomPlayerView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { ShipPlacementEditor } from '@/features/ship-placement';
import { Typography } from '@/shared/ui';

import './OnlinePlacementScreen.scss';

export interface OnlinePlacementScreenProps {
  players: RoomPlayerView[];
  currentUserId: string;
  onReady: (placement: PreparedPlacement) => void;
}

export const OnlinePlacementScreen: FC<OnlinePlacementScreenProps> = ({ players, currentUserId, onReady }) => (
  <ShipPlacementEditor
    playerInfo={
      <div className="online-placement-screen__players">
        {players.map((player) => (
          <div key={player.id} className="online-placement-screen__player">
            <Typography color="secondary" variant="small">
              {player.id === currentUserId ? 'Вы' : 'Соперник'}
            </Typography>
            <Typography weight="medium">{player.displayName}</Typography>
          </div>
        ))}
      </div>
    }
    onReady={onReady}
  />
);
