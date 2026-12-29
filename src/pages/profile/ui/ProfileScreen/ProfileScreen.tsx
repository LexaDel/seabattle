import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useFriendsQuery } from '@/features/friends';
import { useProfileQuery } from '@/features/profile';
import { useTranslation } from '@/shared/i18n';
import { Avatar, Button, PageHeader, Panel, Typography } from '@/shared/ui';

import { ProfileTabs } from './ProfileTabs';

import './ProfileScreen.scss';

interface ProfileScreenProps {
  onBack: () => void;
  onOpenOnlineLobby?: () => void;
}

export const ProfileScreen: FC<ProfileScreenProps> = ({ onBack, onOpenOnlineLobby }) => {
  const t = useTranslation();
  const { user, logout } = useAuth();
  const { data, error, isLoading, refetch } = useProfileQuery();
  const { data: friendsOverview } = useFriendsQuery();
  const incomingCount = friendsOverview?.incoming.length ?? 0;
  const handleRetry = () => {
    void refetch();
  };
  const handleLogout = () => {
    void logout();
  };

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

        <ProfileTabs
          stats={data}
          isLoading={isLoading}
          error={error}
          onRetry={handleRetry}
          incomingCount={incomingCount}
          userId={user?.id ?? ''}
          onOpenOnlineLobby={onOpenOnlineLobby}
        />

        <div className="profile-screen__actions">
          <Button variant="danger" onClick={handleLogout}>
            {t('userMenu.logout')}
          </Button>
        </div>
      </Panel>
    </section>
  );
};
