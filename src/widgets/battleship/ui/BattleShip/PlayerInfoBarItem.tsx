import type { FC } from 'react';

import { type TurnIndicatorOwner, TurnIndicator } from '@/entities/game';
import { useTranslation } from '@/shared/i18n';
import { Button, Typography } from '@/shared/ui';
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
  onInfoClick: () => void;
}

export const PlayerInfoBarItem: FC<PlayerInfoBarItemProps> = ({ player, active, turnOwner, onInfoClick }) => {
  const t = useTranslation();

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
      {active && <span className="battle-players-bar__sr-only">{t('game.battle.turn')}</span>}
      <Button
        variant="secondary"
        size="small"
        className="battle-players-bar__info"
        aria-label={t('game.battle.playerStatsAria', { name: player.name })}
        aria-haspopup="dialog"
        onClick={onInfoClick}
      >
        i
      </Button>
    </div>
  );
};
