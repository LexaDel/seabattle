import type { MessageKey } from '@/shared/i18n';
import type { PreparedPlacement } from '@seabattle/game-core';
import type { RoomPlayerView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { ShipPlacementEditor } from '@/features/ship-placement';
import { useTranslation } from '@/shared/i18n';
import { useCountdown } from '@/shared/lib';
import { CountdownTimer, Typography } from '@/shared/ui';

import './OnlinePlacementScreen.scss';

export interface OnlinePlacementScreenProps {
  players: RoomPlayerView[];
  currentUserId: string;
  isOnline: boolean;
  isSubmitting?: boolean;
  error?: MessageKey | null;
  placementDeadline?: string | null;
  onReady: (placement: PreparedPlacement) => void;
}

export const OnlinePlacementScreen: FC<OnlinePlacementScreenProps> = ({
  players,
  currentUserId,
  isOnline,
  isSubmitting = false,
  error = null,
  placementDeadline = null,
  onReady,
}) => {
  const t = useTranslation();
  const offlineReason: MessageKey | null = isOnline ? null : 'online.placement.offline';
  const remainingSeconds = useCountdown(placementDeadline);
  const timerStatus = isSubmitting
    ? t('online.placement.waitingServer')
    : placementDeadline && remainingSeconds === 0
      ? t('online.placement.timeout')
      : null;

  return (
    <ShipPlacementEditor
      playerInfo={
        <div className="online-placement-screen__players">
          {players.map((player) => (
            <div key={player.id} className="online-placement-screen__player">
              <Typography color="secondary" variant="small">
                {player.id === currentUserId ? t('online.player.you') : t('online.player.opponent')}
              </Typography>
              <Typography weight="medium">{player.displayName}</Typography>
            </div>
          ))}
        </div>
      }
      timer={
        placementDeadline ? (
          <CountdownTimer
            label={t('online.placement.timerLabel')}
            remainingSeconds={remainingSeconds}
            status={timerStatus}
          />
        ) : undefined
      }
      confirmLabel={t('online.placement.confirm')}
      confirmDisabled={!isOnline}
      confirmDisabledReason={offlineReason}
      confirmError={error}
      confirmPending={isSubmitting}
      onReady={onReady}
    />
  );
};
