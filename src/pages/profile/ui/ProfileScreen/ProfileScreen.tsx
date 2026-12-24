import type { FC } from 'react';
import { useTranslation } from '@/shared/i18n';

import { StatCard } from '@/entities/player';
import { getAuthErrorMessage, useAuth } from '@/features/auth';
import { getWinRate, useProfileQuery } from '@/features/profile';
import { Alert, Avatar, Button, PageHeader, Panel, Typography } from '@/shared/ui';

import './ProfileScreen.scss';

interface ProfileScreenProps {
  onBack: () => void;
}

export const ProfileScreen: FC<ProfileScreenProps> = ({ onBack }) => {
  const t = useTranslation();
  const { user } = useAuth();
  const { data, error, isLoading, refetch } = useProfileQuery();
  const winRate = data === undefined ? null : getWinRate(data.wins, data.losses);
  const initials = user?.displayName.trim().slice(0, 1).toUpperCase() || 'U';
  const hasNoGames = data !== undefined && data.wins === 0 && data.losses === 0;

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
          <Alert variant="error" className="profile-screen-error">
            <Typography as="span" color="inherit">
              {getAuthErrorMessage(error, t)}
            </Typography>
            <Button
              size="small"
              onClick={() => {
                void refetch();
              }}
            >
              Повторить
            </Button>
          </Alert>
        )}

        {data !== undefined && (
          <>
            {hasNoGames && (
              <Typography variant="body" color="secondary">
                Сыгранных матчей пока нет.
              </Typography>
            )}
            <div className="profile-screen-stats">
              <StatCard label="Победы" value={data.wins} />
              <StatCard label="Поражения" value={data.losses} />
              <StatCard label="Процент побед" value={winRate === null ? '—' : `${winRate}%`} />
            </div>
          </>
        )}
      </Panel>
    </section>
  );
};
