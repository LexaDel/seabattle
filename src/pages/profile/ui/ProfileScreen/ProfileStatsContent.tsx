import type { ProfileStats } from '@/features/profile';
import type { FC } from 'react';

import { StatCard } from '@/entities/player';
import { getAuthErrorMessage } from '@/features/auth';
import { ExtendedStatsContent, getWinRate } from '@/features/profile';
import { useTranslation } from '@/shared/i18n';
import { Alert, Button, Typography } from '@/shared/ui';

import './ProfileStatsContent.scss';

interface ProfileStatsContentProps {
  stats?: ProfileStats;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
}

export const ProfileStatsContent: FC<ProfileStatsContentProps> = ({ stats, isLoading, error, onRetry }) => {
  const t = useTranslation();
  const winRate = stats === undefined ? null : getWinRate(stats.wins, stats.losses);
  const hasNoGames = stats !== undefined && stats.wins === 0 && stats.losses === 0;

  return (
    <div className="profile-stats-content">
      {isLoading && <Typography role="status">{t('profile.loading')}</Typography>}

      {error !== null && (
        <Alert variant="error" className="profile-stats-content__error">
          <Typography as="span" color="inherit">
            {t(getAuthErrorMessage(error))}
          </Typography>
          <Button size="small" onClick={onRetry}>
            {t('profile.retry')}
          </Button>
        </Alert>
      )}

      {stats !== undefined && (
        <>
          {hasNoGames && (
            <Typography variant="body" color="secondary">
              {t('profile.empty')}
            </Typography>
          )}
          <div className="profile-stats-content__stats">
            <StatCard label={t('profile.wins')} value={stats.wins} />
            <StatCard label={t('profile.losses')} value={stats.losses} />
            <StatCard label={t('profile.winRate')} value={winRate === null ? '—' : `${winRate}%`} />
          </div>
        </>
      )}

      <ExtendedStatsContent />
    </div>
  );
};
