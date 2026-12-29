import type { ProfileStats } from '@/features/profile';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Icon, Tab, Tabs } from '@/shared/ui';
import { useState } from 'react';

import { ProfileFriendsContent } from './ProfileFriendsContent';
import { ProfileStatsContent } from './ProfileStatsContent';

import './ProfileTabs.scss';

interface ProfileTabsProps {
  stats?: ProfileStats;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  incomingCount: number;
  userId: string;
  onOpenOnlineLobby?: () => void;
}

type ProfileTab = 'stats' | 'friends';

export const ProfileTabs: FC<ProfileTabsProps> = ({
  stats,
  isLoading,
  error,
  onRetry,
  incomingCount,
  userId,
  onOpenOnlineLobby,
}) => {
  const t = useTranslation();
  const [activeTab, setActiveTab] = useState<ProfileTab>('stats');

  return (
    <Tabs
      ariaLabel={t('profile.tabs.label')}
      activeValue={activeTab}
      onChange={(value) => {
        setActiveTab(value as ProfileTab);
      }}
    >
      <Tab value="stats" label={t('profile.tabs.stats')} icon={<Icon name="bar-chart" />}>
        <ProfileStatsContent stats={stats} isLoading={isLoading} error={error} onRetry={onRetry} />
      </Tab>

      <Tab
        value="friends"
        label={
          incomingCount > 0 ? (
            <>
              <span aria-hidden="true">{t('profile.tabs.friends')}</span>
              <span className="profile-tabs__sr-only">
                {t('profile.tabs.friendsWithIncoming', { count: incomingCount })}
              </span>
            </>
          ) : (
            t('profile.tabs.friends')
          )
        }
        icon={<Icon name="users" />}
        count={incomingCount > 0 ? incomingCount : undefined}
      >
        <ProfileFriendsContent userId={userId} onOpenOnlineLobby={onOpenOnlineLobby} />
      </Tab>
    </Tabs>
  );
};
