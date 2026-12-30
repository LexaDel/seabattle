import type { FC } from 'react';

import { useI18n, useTranslation } from '@/shared/i18n';
import { BarChart, Panel } from '@/shared/ui';

import type { ExtendedStats } from '../../model';

import { getMatchesByDayChartItems } from '../../model';

import './MatchesByDayChart.scss';

export interface MatchesByDayChartProps {
  days?: ExtendedStats['matchesByDay'];
}

export const MatchesByDayChart: FC<MatchesByDayChartProps> = ({ days }) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const title = t('profile.extended.matchesByDay');
  const items = getMatchesByDayChartItems(days ?? [], locale);

  return (
    <Panel className="matches-by-day-chart" hint={t('profile.extended.allTime')} title={title}>
      <BarChart ariaLabel={title} items={items} />
    </Panel>
  );
};
