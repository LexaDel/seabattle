import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { BarChart, Panel, Typography, WinRateRing } from '@/shared/ui';

import { useExtendedStatsQuery } from '../../api';
import { ExtendedStatsKpi } from '../ExtendedStatsKpi';

import './ExtendedStatsContent.scss';

const SHIP_SIZE_LABEL_KEYS = ['game.ships.name1', 'game.ships.name2', 'game.ships.name3', 'game.ships.name4'] as const;

export const ExtendedStatsContent: FC = () => {
  const t = useTranslation();
  const { data } = useExtendedStatsQuery();
  const matchesByDayTitle = t('profile.extended.matchesByDay');

  return (
    <section aria-label={t('profile.extended.sectionLabel')} className="extended-stats-content">
      <ExtendedStatsKpi stats={data} />

      <div className="extended-stats-content__dashboard">
        <Panel className="extended-stats-content__panel" hint={t('profile.extended.allTime')} title={matchesByDayTitle}>
          <BarChart ariaLabel={matchesByDayTitle} items={[]} />
        </Panel>

        <Panel className="extended-stats-content__panel" title={t('profile.extended.ratio')}>
          <WinRateRing
            className="extended-stats-content__ring"
            label={t('profile.extended.ringLabel')}
            legend={[
              { color: 'var(--accent-cyan-fg)', label: t('profile.wins') },
              { color: 'var(--accent-coral-fg)', label: t('profile.losses') },
            ]}
            percent={0}
            valueLabel="—"
          />
        </Panel>
      </div>

      <Panel
        className="extended-stats-content__panel"
        hint={t('profile.extended.allTime')}
        title={t('profile.extended.shipsSunk')}
      >
        <ul className="extended-stats-content__breakdown">
          {SHIP_SIZE_LABEL_KEYS.map((labelKey) => (
            <li key={labelKey} className="extended-stats-content__breakdown-row">
              <Typography as="span" color="secondary" variant="body">
                {t(labelKey)}
              </Typography>
              <Typography as="span" variant="body" weight="medium">
                —
              </Typography>
            </li>
          ))}
        </ul>
      </Panel>
    </section>
  );
};
