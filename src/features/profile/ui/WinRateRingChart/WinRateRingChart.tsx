import type { FC } from 'react';

import { useI18n, useTranslation } from '@/shared/i18n';
import { Panel, WinRateRing } from '@/shared/ui';

import type { ExtendedStats } from '../../model';

import { getWinRateRingValues } from '../../model';

import './WinRateRingChart.scss';

export interface WinRateRingChartProps {
  stats?: ExtendedStats;
}

export const WinRateRingChart: FC<WinRateRingChartProps> = ({ stats }) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const values = getWinRateRingValues(stats, locale);
  const winsLabel =
    values.winsText === null ? t('profile.wins') : t('profile.extended.ringLegendWins', { count: values.winsText });
  const lossesLabel =
    values.lossesText === null
      ? t('profile.losses')
      : t('profile.extended.ringLegendLosses', { count: values.lossesText });

  return (
    <Panel className="win-rate-ring-chart" title={t('profile.extended.ratio')}>
      <WinRateRing
        className="win-rate-ring-chart__ring"
        label={t('profile.extended.ringLabel')}
        legend={[
          { color: 'var(--accent-cyan-fg)', label: winsLabel },
          { color: 'var(--accent-coral-fg)', label: lossesLabel },
        ]}
        percent={values.percent}
        valueLabel={values.valueLabel}
      />
    </Panel>
  );
};
