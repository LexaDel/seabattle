import type { FC } from 'react';

import { StatCard } from '@/entities/player';
import { useI18n, useTranslation } from '@/shared/i18n';

import type { ExtendedStats } from '../../model';

import { getExtendedStatsKpiValues } from '../../model';

import './ExtendedStatsKpi.scss';

export interface ExtendedStatsKpiProps {
  stats?: ExtendedStats;
}

export const ExtendedStatsKpi: FC<ExtendedStatsKpiProps> = ({ stats }) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const values = getExtendedStatsKpiValues(stats, locale);

  return (
    <div className="extended-stats-kpi">
      <StatCard label={t('profile.extended.totalMatches')} value={values.totalMatches} />
      <StatCard label={t('profile.extended.wins')} value={values.wins} />
      <StatCard label={t('profile.extended.bestStreak')} value={values.bestStreak} />
      <StatCard label={t('profile.extended.avgAccuracy')} value={values.avgAccuracy} />
    </div>
  );
};
