import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';

import './PlayerStatsTable.scss';

export interface PlayerStatsTableProps {
  name: string;
  hits: number;
  misses: number;
  accuracy?: number | null;
}

export const PlayerStatsTable: FC<PlayerStatsTableProps> = ({ name, hits, misses, accuracy }) => {
  const t = useTranslation();

  return (
    <table className="player-stats-table" aria-label={t('game.battle.playerStatsAria', { name })}>
      <tbody>
        <tr>
          <th scope="row">{t('game.stats.hits')}</th>
          <td>{hits}</td>
        </tr>
        <tr>
          <th scope="row">{t('game.stats.misses')}</th>
          <td>{misses}</td>
        </tr>
        {accuracy !== null && accuracy !== undefined && (
          <tr>
            <th scope="row">{t('game.stats.accuracy')}</th>
            <td>{accuracy}%</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};
