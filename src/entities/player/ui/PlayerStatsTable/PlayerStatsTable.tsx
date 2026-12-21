import type { FC } from 'react';

import './PlayerStatsTable.scss';

export interface PlayerStatsTableProps {
  name: string;
  hits: number;
  misses: number;
  accuracy?: number | null;
}

export const PlayerStatsTable: FC<PlayerStatsTableProps> = ({ name, hits, misses, accuracy }) => (
  <table className="player-stats-table" aria-label={`Статистика игрока ${name}`}>
    <tbody>
      <tr>
        <th scope="row">Попаданий</th>
        <td>{hits}</td>
      </tr>
      <tr>
        <th scope="row">Промахов</th>
        <td>{misses}</td>
      </tr>
      {accuracy !== null && accuracy !== undefined && (
        <tr>
          <th scope="row">Точность</th>
          <td>{accuracy}%</td>
        </tr>
      )}
    </tbody>
  </table>
);
