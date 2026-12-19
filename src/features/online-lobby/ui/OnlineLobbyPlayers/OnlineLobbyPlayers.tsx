import type { RoomPlayerView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { Badge, Typography } from '@/shared/ui';

import './OnlineLobbyPlayers.scss';

interface OnlineLobbyPlayersProps {
  players: RoomPlayerView[];
}

export const OnlineLobbyPlayers: FC<OnlineLobbyPlayersProps> = ({ players }) => (
  <ul className="online-lobby-players">
    {players.map((player, index) => (
      <li key={player.id} className="online-lobby-player">
        <Typography as="span" className="online-lobby-player__name" weight="medium">
          {player.displayName}
          {index === 0 ? ' (хост)' : ''}
        </Typography>
        <span className="online-lobby-player__statuses">
          <Badge variant={player.ready ? 'win' : 'draw'}>{player.ready ? 'Готов' : 'Не готов'}</Badge>
          <Badge variant={player.connected ? 'win' : 'loss'}>{player.connected ? 'Онлайн' : 'Отключился'}</Badge>
        </span>
      </li>
    ))}
  </ul>
);
