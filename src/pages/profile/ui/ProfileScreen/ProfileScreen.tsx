import type { FC } from 'react';

import { StatCard } from '@/entities/player';
import { getAuthErrorMessage, useAuth } from '@/features/auth';
import { getWinRate, useProfileQuery } from '@/features/profile';
import { useTranslation } from '@/shared/i18n';
import { Alert, Avatar, Button, PageHeader, Panel, Typography } from '@/shared/ui';

import './ProfileScreen.scss';

interface ProfileScreenProps {
  onBack: () => void;
}

export const ProfileScreen: FC<ProfileScreenProps> = ({ onBack }) => {
  const t = useTranslation();
  const { user, logout } = useAuth();
  const { data, error, isLoading, refetch } = useProfileQuery();
  const winRate = data === undefined ? null : getWinRate(data.wins, data.losses);
  const hasNoGames = data !== undefined && data.wins === 0 && data.losses === 0;

  return (
    <section className="profile-screen">
      <PageHeader
        title={t('profile.title')}
        subtitle={t('profile.subtitle')}
        actions={
          <Button size="small" onClick={onBack}>
            {t('common.backHome')}
          </Button>
        }
      />

      <Panel className="profile-screen__panel">
        <div className="profile-screen__identity">
          <Avatar size="lg" aria-hidden="true" name={user?.displayName ?? ''} />
          <dl className="profile-screen-name">
            <Typography as="dt" variant="caption" color="muted">
              {t('profile.playerName')}
            </Typography>
            <Typography as="dd" variant="body" weight="bold">
              {user?.displayName}
            </Typography>
          </dl>
        </div>

        {isLoading && <Typography role="status">{t('profile.loading')}</Typography>}

        {error !== null && (
          <Alert variant="error" className="profile-screen-error">
            <Typography as="span" color="inherit">
              {t(getAuthErrorMessage(error))}
            </Typography>
            <Button
              size="small"
              onClick={() => {
                void refetch();
              }}
            >
              {t('profile.retry')}
            </Button>
          </Alert>
        )}

        {data !== undefined && (
          <>
            {hasNoGames && (
              <Typography variant="body" color="secondary">
                {t('profile.empty')}
              </Typography>
            )}
            <div className="profile-screen-stats">
              <StatCard label={t('profile.wins')} value={data.wins} />
              <StatCard label={t('profile.losses')} value={data.losses} />
              <StatCard label={t('profile.winRate')} value={winRate === null ? '—' : `${winRate}%`} />
            </div>
          </>
        )}

        <div className="profile-screen__actions">
          <Button
            variant="danger"
            onClick={() => {
              void logout();
            }}
          >
            {t('userMenu.logout')}
          </Button>
        </div>
      </Panel>
    </section>
  );
};
