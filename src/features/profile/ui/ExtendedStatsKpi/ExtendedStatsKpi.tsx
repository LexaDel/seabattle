import type { FC } from 'react';

import { StatCard } from '@/entities/player';
import { useTranslation } from '@/shared/i18n';

import './ExtendedStatsKpi.scss';

const KPI_LABEL_KEYS = [
  'profile.extended.totalMatches',
  'profile.extended.wins',
  'profile.extended.bestStreak',
  'profile.extended.avgAccuracy',
] as const;

export const ExtendedStatsKpi: FC = () => {
  const t = useTranslation();

  return (
    <div className="extended-stats-kpi">
      {KPI_LABEL_KEYS.map((labelKey) => (
        <StatCard key={labelKey} label={t(labelKey)} value="—" />
      ))}
    </div>
  );
};
