import type { TableHeaderColumn } from '@/shared/ui';
import type { FC, MouseEvent } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Badge, Icon, TableHeader, Typography } from '@/shared/ui';
import clsx from 'clsx';

import type { HistoryMatchListProps } from '../types';

import '../historyShared.scss';
import './HistoryMatchTable.scss';

export const HistoryMatchTable: FC<HistoryMatchListProps> = ({
  matches,
  selectedMatchId,
  detailPanelId,
  onToggleMatch,
}) => {
  const t = useTranslation();

  const handleToggleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const matchId = event.currentTarget.dataset.matchId;

    if (matchId !== undefined) {
      onToggleMatch(matchId);
    }
  };

  const handleRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
    const matchId = event.currentTarget.dataset.matchId;

    if (matchId !== undefined) {
      onToggleMatch(matchId);
    }
  };

  const columns: TableHeaderColumn[] = [
    { key: 'date', label: t('history.table.date') },
    { key: 'opponent', label: t('history.table.opponent') },
    { key: 'mode', label: t('history.table.mode') },
    { key: 'result', label: t('history.table.result') },
    { key: 'moves', label: t('history.table.moves') },
    { key: 'accuracy', label: t('history.table.accuracy') },
    { key: 'rating', label: t('history.table.rating') },
  ];

  return (
    <table className="history__table" aria-label={t('history.table.label')}>
      <TableHeader columns={columns} />
      <tbody>
        {matches.map((match) => {
          const isSelected = selectedMatchId === match.id;

          return (
            <tr
              key={match.id}
              className={clsx('history__row', isSelected && 'history__row--selected')}
              data-match-id={match.id}
              onClick={handleRowClick}
            >
              <td>
                <button
                  type="button"
                  className="history__date-button"
                  data-match-id={match.id}
                  aria-expanded={isSelected}
                  aria-controls={isSelected ? detailPanelId : undefined}
                  aria-label={match.detailsLabel}
                  onClick={handleToggleClick}
                >
                  <time className="history__date" dateTime={match.finishedAt}>
                    {match.dateText}
                  </time>
                  <Icon name={isSelected ? 'chevron-down' : 'chevron-right'} size="sm" />
                </button>
              </td>
              <td className="history__cell-opponent">{match.opponentName}</td>
              <td className="history__cell-mode">{match.modeLabel}</td>
              <td>
                <div className="history__result">
                  <Badge variant={match.result}>{match.resultLabel}</Badge>
                  {match.forfeitLabel !== null && <Badge variant="tag">{match.forfeitLabel}</Badge>}
                </div>
              </td>
              <td>
                <Typography as="span" variant="mono">
                  {match.shotsText}
                </Typography>
              </td>
              <td>
                <Typography as="span" variant="mono">
                  {match.accuracyText}
                </Typography>
              </td>
              <td>
                <Typography as="span" variant="mono" className={clsx(`history__rating--${match.ratingTone}`)}>
                  {match.ratingText}
                </Typography>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
