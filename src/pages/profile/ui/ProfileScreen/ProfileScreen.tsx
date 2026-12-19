import type { FC } from 'react';

import { getAuthErrorMessage, useAuth } from '@/features/auth';
import { getWinRate, useProfileQuery } from '@/features/profile';
import { Avatar, Button, PageHeader, Panel, Typography } from '@/shared/ui';

import './ProfileScreen.scss';

interface ProfileScreenProps {
  onBack: () => void;
}

export const ProfileScreen: FC<ProfileScreenProps> = ({ onBack }) => {
  const { user } = useAuth();
  const { data, error, isLoading, refetch } = useProfileQuery();
  const winRate = data === undefined ? null : getWinRate(data.wins, data.losses);
  const initials = user?.displayName.trim().slice(0, 1).toUpperCase() || 'U';

  return (
    <section className="profile-screen">
      <PageHeader
        title="Профиль"
        subtitle="Аккаунт"
        actions={
          <Button size="small" onClick={onBack}>
            ← На главную
          </Button>
        }
      />

      <Panel className="profile-screen__panel">
        <div className="profile-screen__identity">
          <Avatar size="lg" aria-hidden="true">
            {initials}
          </Avatar>
          <dl className="profile-screen-name">
            <Typography as="dt" variant="caption" color="muted">
              Имя игрока
            </Typography>
            <Typography as="dd" variant="body" weight="bold">
              {user?.displayName}
            </Typography>
          </dl>
        </div>

        {isLoading && <Typography role="status">Загрузка статистики…</Typography>}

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
      </Panel>
    </section>
  );
};
