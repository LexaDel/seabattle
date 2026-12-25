import type { FC } from 'react';

import { PlayerInfoForm } from '@/entities/player';
import { useTranslation } from '@/shared/i18n';
import { Modal, Typography } from '@/shared/ui';

import type { BattleShipPlayerView } from '../../model';

import './InfoPlayerModal.scss';

interface InfoPlayerModalProps {
  player: BattleShipPlayerView;
  active: boolean;
  position: 'left' | 'right';
  onClose: () => void;
}

export const InfoPlayerModal: FC<InfoPlayerModalProps> = ({ player, active, position, onClose }) => {
  const t = useTranslation();

  return (
    <Modal
      className="player-info-modal__backdrop"
      ariaLabel={t('game.battle.playerStatsAriaLabel', { name: player.name })}
      onClose={onClose}
      showCloseButton
    >
      <div className="player-info-modal">
        <Typography as="h2" variant="h3" className="player-info-modal__title">
          {t('game.battle.playerStatsTitle')}
        </Typography>
        <PlayerInfoForm player={player} active={active} position={position} />
      </div>
    </Modal>
  );
};
