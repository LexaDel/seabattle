import type { FC } from 'react';

import { formatNumber, useI18n, useTranslation } from '@/shared/i18n';
import { Panel, ProgressBar, Typography } from '@/shared/ui';

import type { ExtendedStats } from '../../model';

import { getShipsSunkBreakdown } from '../../model';

import './ShipsSunkChart.scss';

export interface ShipsSunkChartProps {
  shipsSunk?: ExtendedStats['shipsSunk'];
}

export const ShipsSunkChart: FC<ShipsSunkChartProps> = ({ shipsSunk }) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const breakdown = getShipsSunkBreakdown(shipsSunk);

  return (
    <Panel className="ships-sunk-chart" hint={t('profile.extended.allTime')} title={t('profile.extended.shipsSunk')}>
      <ul className="ships-sunk-chart__list">
        {breakdown.rows.map((row) => {
          const label = t(row.labelKey);
          const countText = row.count === null ? null : formatNumber(row.count, locale);

          return (
            <li key={row.size} className="ships-sunk-chart__row">
              <div className="ships-sunk-chart__header">
                <Typography as="span" color="secondary" variant="body">
                  {label}
                </Typography>
                <Typography as="span" className="ships-sunk-chart__value" variant="body" weight="semibold">
                  {countText ?? '—'}
                </Typography>
              </div>
              {row.count !== null && (
                <ProgressBar
                  label={label}
                  max={breakdown.maxCount}
                  value={row.count}
                  valueText={t('profile.extended.sunkCountLabel', { count: countText })}
                />
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
};
