import type { FC } from 'react';

import { getAuthErrorMessage, useAuth } from '@/features/auth';
import { getWinRate, useProfileQuery } from '@/features/profile';
import { Button, Typography } from '@/shared/ui';

import './ProfileScreen.scss';

interface ProfileScreenProps {
  onBack: () => void;
}

export const ProfileScreen: FC<ProfileScreenProps> = ({ onBack }) => {
  const { user } = useAuth();
  const { data, error, isLoading, refetch } = useProfileQuery();
  const winRate = data === undefined ? null : getWinRate(data.wins, data.losses);

  return (
    <section className="profile-screen">
      <header className="profile-screen-header">
        <div>
          <Typography variant="caption" color="muted" className="profile-screen-eyebrow">
            Аккаунт
          </Typography>
          <Typography as="h1" variant="h1" className="profile-screen-title">
            Профиль
          </Typography>
        </div>
        <Button size="small" onClick={onBack}>
          ← На главную
        </Button>
      </header>

      <dl className="profile-screen-name">
        <Typography as="dt" variant="caption" color="muted">
          Имя игрока
        </Typography>
        <Typography as="dd" variant="body" weight="bold">
          {user?.displayName}
        </Typography>
      </dl>

      {isLoading && <Typography role="status">Загружаем статистику…</Typography>}

      {error !== null && (
        <div className="profile-screen-error" role="alert">
          <Typography as="span" color="inherit">
            {getAuthErrorMessage(error)}
          </Typography>
          <Button
            size="small"
            onClick={() => {
              void refetch();
            }}
          >
            Повторить
          </Button>
        </div>
      )}

      {data !== undefined && (
        <dl className="profile-screen-stats">
          <div>
            <Typography as="dt" variant="caption" color="muted">
              Победы
            </Typography>
            <Typography as="dd" variant="h2" weight="bold">
              {data.wins}
            </Typography>
          </div>
          <div>
            <Typography as="dt" variant="caption" color="muted">
              Поражения
            </Typography>
            <Typography as="dd" variant="h2" weight="bold">
              {data.losses}
            </Typography>
          </div>
          <div>
            <Typography as="dt" variant="caption" color="muted">
              Процент побед
            </Typography>
            <Typography as="dd" variant="h2" weight="bold">
              {winRate === null ? '—' : `${winRate}%`}
            </Typography>
          </div>
        </dl>
      )}
    </section>
  );
};
