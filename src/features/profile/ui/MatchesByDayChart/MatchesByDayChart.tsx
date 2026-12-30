import type { BarChartItem } from '@/shared/ui';
import type { FC } from 'react';

import { useI18n, useTranslation } from '@/shared/i18n';
import { BarChart, Panel, Typography } from '@/shared/ui';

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
  const items: BarChartItem[] = getMatchesByDayChartItems(days ?? [], locale).map((item) => {
    const countLabel = t('profile.extended.dayMatchesCount', { count: item.value });

    return {
      label: item.label,
      tickLabel: item.tickLabel,
      value: item.value,
      title: countLabel,
      ariaLabel: `${item.dateText}, ${countLabel}`,
      tooltip: (
        <>
          <span className="matches-by-day-chart__tooltip-date">{item.dateText}</span>
          <span className="matches-by-day-chart__tooltip-count">{countLabel}</span>
        </>
      ),
    };
  });

  return (
    <Panel className="matches-by-day-chart" hint={t('profile.extended.allTime')} title={title}>
      {days !== undefined && days.length === 0 ? (
        <Typography className="matches-by-day-chart__empty" color="secondary" variant="body">
          {t('profile.extended.noMatchesYet')}
        </Typography>
      ) : (
        <BarChart ariaLabel={title} items={items} />
      )}
    </Panel>
  );
};
