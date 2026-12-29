import type { FC, KeyboardEvent } from 'react';

import { StatCard } from '@/entities/player';
import { getAuthErrorMessage, useAuth } from '@/features/auth';
import { PresenceVisibilityPanel, useFriendsQuery } from '@/features/friends';
import { getWinRate, useProfileQuery } from '@/features/profile';
import { useTranslation } from '@/shared/i18n';
import { Alert, Avatar, Button, PageHeader, Panel, Typography } from '@/shared/ui';
import clsx from 'clsx';
import { useRef, useState } from 'react';

import './ProfileScreen.scss';

interface ProfileScreenProps {
  onBack: () => void;
}

const PROFILE_TABS = ['stats', 'friends'] as const;
type ProfileTab = (typeof PROFILE_TABS)[number];

export const ProfileScreen: FC<ProfileScreenProps> = ({ onBack }) => {
  const t = useTranslation();
  const { user, logout } = useAuth();
  const { data, error, isLoading, refetch } = useProfileQuery();
  const { data: friendsOverview } = useFriendsQuery();
  const [activeTab, setActiveTab] = useState<ProfileTab>('stats');
  const tabRefs = useRef<Record<ProfileTab, HTMLButtonElement | null>>({ stats: null, friends: null });
  const winRate = data === undefined ? null : getWinRate(data.wins, data.losses);
  const hasNoGames = data !== undefined && data.wins === 0 && data.losses === 0;
  const incomingCount = friendsOverview?.incoming.length ?? 0;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentTab: ProfileTab) => {
    const currentIndex = PROFILE_TABS.indexOf(currentTab);
    let nextIndex: number;

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % PROFILE_TABS.length;
        break;
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + PROFILE_TABS.length) % PROFILE_TABS.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = PROFILE_TABS.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextTab = PROFILE_TABS[nextIndex];

    if (nextTab === undefined) {
      return;
    }

    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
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

        <div role="tablist" aria-label={t('profile.tabs.label')} className="profile-screen__tabs">
          <button
            ref={(element) => {
              tabRefs.current.stats = element;
            }}
            id="profile-tab-stats"
            type="button"
            role="tab"
            aria-selected={activeTab === 'stats'}
            aria-controls="profile-panel-stats"
            tabIndex={activeTab === 'stats' ? 0 : -1}
            className={clsx('profile-screen__tab', activeTab === 'stats' && 'profile-screen__tab--active')}
            onClick={() => {
              setActiveTab('stats');
            }}
            onKeyDown={(event) => {
              handleTabKeyDown(event, 'stats');
            }}
          >
            {t('profile.tabs.stats')}
          </button>
          <button
            ref={(element) => {
              tabRefs.current.friends = element;
            }}
            id="profile-tab-friends"
            type="button"
            role="tab"
            aria-selected={activeTab === 'friends'}
            aria-controls="profile-panel-friends"
            tabIndex={activeTab === 'friends' ? 0 : -1}
            aria-label={incomingCount > 0 ? t('profile.tabs.friendsWithIncoming', { count: incomingCount }) : undefined}
            className={clsx('profile-screen__tab', activeTab === 'friends' && 'profile-screen__tab--active')}
            onClick={() => {
              setActiveTab('friends');
            }}
            onKeyDown={(event) => {
              handleTabKeyDown(event, 'friends');
            }}
          >
            {t('profile.tabs.friends')}
            {incomingCount > 0 && (
              <span className="profile-screen__tab-counter" aria-hidden="true">
                {incomingCount}
              </span>
            )}
          </button>
        </div>

        <div
          id="profile-panel-stats"
          role="tabpanel"
          aria-labelledby="profile-tab-stats"
          hidden={activeTab !== 'stats'}
          className="profile-screen__tabpanel"
        >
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
        </div>

        <div
          id="profile-panel-friends"
          role="tabpanel"
          aria-labelledby="profile-tab-friends"
          hidden={activeTab !== 'friends'}
          className="profile-screen__tabpanel"
        >
          <PresenceVisibilityPanel key={user?.id ?? ''} userId={user?.id ?? ''} />
        </div>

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
