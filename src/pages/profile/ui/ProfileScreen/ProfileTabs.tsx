import type { ProfileStats } from '@/features/profile';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Icon, Tab, Tabs, VisuallyHidden } from '@/shared/ui';
import { useSearchParams } from 'react-router';

import { ProfileFriendsContent } from './ProfileFriendsContent';
import { ProfileStatsContent } from './ProfileStatsContent';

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

function parseProfileTab(value: string | null): ProfileTab {
  if (value === 'friends') {
    return value;
  }

  return 'stats';
}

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
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseProfileTab(searchParams.get('tab'));
  const handleTabChange = (value: string) => {
    if (value !== 'stats' && value !== 'friends') {
      return;
    }

    const next = new URLSearchParams(searchParams);
    if (value === 'stats') {
      next.delete('tab');
    } else {
      next.set('tab', value);
    }
    setSearchParams(next, { replace: true });
  };

  return (
    <Tabs ariaLabel={t('profile.tabs.label')} activeValue={activeTab} onChange={handleTabChange}>
      <Tab value="stats" label={t('profile.tabs.stats')} icon={<Icon name="bar-chart" />}>
        <ProfileStatsContent stats={stats} isLoading={isLoading} error={error} onRetry={onRetry} />
      </Tab>

      <Tab
        value="friends"
        label={
          incomingCount > 0 ? (
            <>
              <span aria-hidden="true">{t('profile.tabs.friends')}</span>
              <VisuallyHidden>{t('profile.tabs.friendsWithIncoming', { count: incomingCount })}</VisuallyHidden>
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
