import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';

import { useExtendedStatsQuery } from '../../api';
import { ExtendedStatsKpi } from '../ExtendedStatsKpi';
import { MatchesByDayChart } from '../MatchesByDayChart';
import { ShipsSunkChart } from '../ShipsSunkChart';
import { WinRateRingChart } from '../WinRateRingChart';

import './ExtendedStatsContent.scss';

export const ExtendedStatsContent: FC = () => {
  const t = useTranslation();
  const { data } = useExtendedStatsQuery();

  return (
    <section aria-label={t('profile.extended.sectionLabel')} className="extended-stats-content">
      <ExtendedStatsKpi stats={data} />

      <div className="extended-stats-content__dashboard">
        <MatchesByDayChart days={data?.matchesByDay} />

        <WinRateRingChart stats={data} />
      </div>

      <ShipsSunkChart shipsSunk={data?.shipsSunk} />
    </section>
  );
};
