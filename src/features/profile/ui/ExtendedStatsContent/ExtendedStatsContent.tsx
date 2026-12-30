import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Typography, VisuallyHidden } from '@/shared/ui';

import { useExtendedStatsQuery } from '../../api';
import { ExtendedStatsError } from '../ExtendedStatsError';
import { ExtendedStatsKpi } from '../ExtendedStatsKpi';
import { MatchesByDayChart } from '../MatchesByDayChart';
import { ShipsSunkChart } from '../ShipsSunkChart';
import { WinRateRingChart } from '../WinRateRingChart';

import './ExtendedStatsContent.scss';

export interface ExtendedStatsContentProps {
  onOpenOnlineLobby?: () => void;
}

export const ExtendedStatsContent: FC<ExtendedStatsContentProps> = ({ onOpenOnlineLobby }) => {
  const t = useTranslation();
  const { data, error, isLoading, isFetching, refetch } = useExtendedStatsQuery();
  const sectionLabel = t('profile.extended.sectionLabel');

  const handleRetry = () => {
    void refetch();
  };

  const handleOpenOnlineLobby = () => {
    onOpenOnlineLobby?.();
  };

  if (data === undefined) {
    if (error !== null) {
      return (
        <section aria-label={sectionLabel} className="extended-stats-content">
          <ExtendedStatsError error={error} onRetry={handleRetry} />
        </section>
      );
    }

    if (!isLoading) {
      return null;
    }

    return (
      <section aria-label={sectionLabel} className="extended-stats-content">
        <Typography role="status">{t('profile.extended.loading')}</Typography>
      </section>
    );
  }

  return (
    <section aria-label={sectionLabel} className="extended-stats-content" aria-busy={isFetching || undefined}>
      {isFetching && <VisuallyHidden role="status">{t('profile.extended.loading')}</VisuallyHidden>}

      {error !== null && <ExtendedStatsError error={error} onRetry={handleRetry} />}

      {data.matches === 0 ? (
        <div className="extended-stats-content__empty">
          <Typography variant="body" color="secondary">
            {t('profile.extended.empty')}
          </Typography>
          <Button onClick={handleOpenOnlineLobby}>{t('profile.extended.playOnline')}</Button>
        </div>
      ) : (
        <>
          <ExtendedStatsKpi stats={data} />

          <div className="extended-stats-content__dashboard">
            <MatchesByDayChart days={data.matchesByDay} />

            <WinRateRingChart stats={data} />
          </div>

          <ShipsSunkChart shipsSunk={data.shipsSunk} />
        </>
      )}
    </section>
  );
};
