import type { FC } from 'react';

import { type TurnIndicatorOwner, TurnIndicator } from '@/entities/game';
import { useTranslation } from '@/shared/i18n';
import { Button, Typography, VisuallyHidden } from '@/shared/ui';
import clsx from 'clsx';

import './PlayerInfoBarItem.scss';

export interface PlayerInfoBarPlayer {
  id: string;
  name: string;
}

interface PlayerInfoBarItemProps {
  player: PlayerInfoBarPlayer;
  active: boolean;
  turnOwner: TurnIndicatorOwner;
  onInfoClick: (playerId: string) => void;
}

export const PlayerInfoBarItem: FC<PlayerInfoBarItemProps> = ({ player, active, turnOwner, onInfoClick }) => {
  const t = useTranslation();
  const handleInfoClick = () => {
    onInfoClick(player.id);
  };

  return (
    <div
      className={clsx('battle-players-bar__player', active && 'battle-players-bar__player--active')}
      aria-current={active ? 'true' : undefined}
    >
      <span className="battle-players-bar__turn" aria-hidden="true">
        {active && <TurnIndicator owner={turnOwner} variant="dot" />}
      </span>
      <Typography
        as="span"
        variant="body"
        weight="semibold"
        color={active ? 'primary' : 'muted'}
        className="battle-players-bar__name"
      >
        {player.name}
      </Typography>
      {active && <VisuallyHidden>{t('game.battle.turn')}</VisuallyHidden>}
      <Button
        variant="secondary"
        size="small"
        className="battle-players-bar__info"
        aria-label={t('game.battle.playerStatsAria', { name: player.name })}
        aria-haspopup="dialog"
        onClick={handleInfoClick}
      >
        i
      </Button>
    </div>
  );
};
