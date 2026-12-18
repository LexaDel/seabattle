import type { IShip } from '@seabattle/game-core';
import type { FC, JSX } from 'react';

import { ShipForm } from '@/entities/ship';
import clsx from 'clsx';

import './PlayerInfoForm.scss';

export interface PlayerInfoView {
  name: string;
  kills: number;
  misses: number;
  isPC?: boolean;
  ships?: Map<number, IShip>;
}

interface PlayerInfoProps {
  active: boolean;
  player: PlayerInfoView;
  position: string;
}

function renderShips(ships: Map<number, IShip>): JSX.Element[] {
  return Array.from(ships, ([key, ship]) => <ShipForm size={ship.getSize()} key={key} />);
}

export const PlayerInfoForm: FC<PlayerInfoProps> = ({ active, player, position }) => {
  const className = clsx('player-info-container', active && 'active', position);
  const playerNameCls = clsx('player-name', player.isPC && 'computer');
  return (
    <div className={className}>
      <div className={playerNameCls}>{player.name}</div>
      <div className="player-shots">
        <div className="player-kill">Убито: {player.kills}</div>
        <div className="player-miss">Промахов: {player.misses}</div>
      </div>
      {player.ships !== undefined && (
        <div className="player-ships">
          Кораблей осталось: {player.ships.size}
          {renderShips(player.ships)}
        </div>
      )}
    </div>
  );
};
