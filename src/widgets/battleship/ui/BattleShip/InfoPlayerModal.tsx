import type { FC } from 'react';

import { StatusBar, StatusBarStat } from '@/entities/game';
import { PlayerInfoForm } from '@/entities/player';
import { Modal, Typography } from '@/shared/ui';

import type { BattleShipPlayerView, BattleShipStatusStats } from '../../model';

import './InfoPlayerModal.scss';

interface InfoPlayerModalProps {
  player: BattleShipPlayerView;
  active: boolean;
  position: 'left' | 'right';
  stats: BattleShipStatusStats;
  onClose: () => void;
}

export const InfoPlayerModal: FC<InfoPlayerModalProps> = ({ player, active, position, stats, onClose }) => (
  <Modal
    className="player-info-modal__backdrop"
    ariaLabel={`Статистика игрока ${player.name}`}
    onClose={onClose}
    showCloseButton
  >
    <div className="player-info-modal">
      <Typography as="h2" variant="h3" className="player-info-modal__title">
        Статистика игрока
      </Typography>
      <PlayerInfoForm player={player} active={active} position={position} />
      <StatusBar className="player-info-modal__stats">
        <StatusBarStat label="Попаданий" value={stats.hits} />
        <StatusBarStat label="Промахов" value={stats.misses} />
        {stats.accuracy !== null && <StatusBarStat label="Точность" value={`${stats.accuracy}%`} />}
      </StatusBar>
    </div>
  </Modal>
);
