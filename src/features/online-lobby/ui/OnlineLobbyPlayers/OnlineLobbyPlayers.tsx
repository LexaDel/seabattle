import type { RoomPlayerView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Badge, Typography } from '@/shared/ui';

import './OnlineLobbyPlayers.scss';

interface OnlineLobbyPlayersProps {
  players: RoomPlayerView[];
}

export const OnlineLobbyPlayers: FC<OnlineLobbyPlayersProps> = ({ players }) => {
  const t = useTranslation();

  return (
    <ul className="online-lobby-players">
      {players.map((player, index) => (
        <li key={player.id} className="online-lobby-player">
          <Typography as="span" className="online-lobby-player__name" weight="medium">
            {player.displayName}
            {index === 0 ? ` ${t('online.player.host')}` : ''}
          </Typography>
          <span className="online-lobby-player__statuses">
            <Badge variant={player.ready ? 'win' : 'draw'}>
              {player.ready ? t('online.player.ready') : t('online.player.notReady')}
            </Badge>
            <Badge variant={player.connected ? 'win' : 'loss'}>
              {player.connected ? t('online.player.online') : t('online.player.offline')}
            </Badge>
          </span>
        </li>
      ))}
    </ul>
  );
};
