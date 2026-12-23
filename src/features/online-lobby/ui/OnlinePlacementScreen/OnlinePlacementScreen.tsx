import type { PreparedPlacement } from '@seabattle/game-core';
import type { RoomPlayerView } from '@seabattle/game-protocol';
import type { FC } from 'react';

import { ShipPlacementEditor } from '@/features/ship-placement';
import { useCountdown } from '@/shared/lib';
import { CountdownTimer, Typography } from '@/shared/ui';

import './OnlinePlacementScreen.scss';

export interface OnlinePlacementScreenProps {
  players: RoomPlayerView[];
  currentUserId: string;
  isOnline: boolean;
  isSubmitting?: boolean;
  error?: string | null;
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
  const offlineReason = isOnline ? null : 'Нет соединения с сервером.';
  const remainingSeconds = useCountdown(placementDeadline);
  const timerStatus = isSubmitting
    ? 'Ожидаем ответ сервера.'
    : placementDeadline && remainingSeconds === 0
      ? 'Время вышло. Ожидаем ответ сервера.'
      : null;

  return (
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
      timer={
        placementDeadline ? (
          <CountdownTimer
            label="Осталось времени на расстановку"
            remainingSeconds={remainingSeconds}
            status={timerStatus}
          />
        ) : undefined
      }
      confirmLabel="Готово"
      confirmDisabled={!isOnline}
      confirmDisabledReason={offlineReason}
      confirmError={error}
      confirmPending={isSubmitting}
      onReady={onReady}
    />
  );
};
