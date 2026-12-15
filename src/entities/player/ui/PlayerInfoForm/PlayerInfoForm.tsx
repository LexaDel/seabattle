import type { FC } from 'react';

import * as React from 'react';

import type { IShip } from '../../../ship';
import type { PlayerInfo } from '../../model/types';

import { ShipForm } from '../../../ship';

import './PlayerInfoForm.scss';

interface PlayerInfoProps {
  active: boolean;
  player: PlayerInfo;
  position: string;
}

function renderShips(ships: Map<number, IShip>): React.JSX.Element[] {
  const shipForm: React.JSX.Element[] = [];
  ships.forEach((ship: IShip, key: number) => {
    shipForm.push(<ShipForm size={ship.getSize()} key={key} />);
  });
  return shipForm;
}

export const PlayerInfoForm: FC<PlayerInfoProps> = ({ active, player, position }) => {
  const className = `player-info-container ${active ? 'active' : ''} ${position}`;
  const playerNameCls = `player-name ${player.isPC ? 'computer' : ''}`;
  return (
    <div className={className}>
      <div className={playerNameCls}>{player.name}</div>
      <div className="player-shots">
        <div className="player-kill">Убито: {player.kills}</div>
        <div className="player-miss">Промахов: {player.misses}</div>
      </div>
      <div className="player-ships">
        {' '}
        Кораблей осталось: {player.ships.size}
        {renderShips(player.ships)}
      </div>
    </div>
  );
};
