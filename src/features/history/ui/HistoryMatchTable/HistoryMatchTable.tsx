import type { FC, MouseEvent } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Badge, Icon, Typography } from '@/shared/ui';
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

  return (
    <div className="history__table-wrap">
      <table className="history__table" aria-label={t('history.table.label')}>
        <thead>
          <tr>
            <th scope="col">{t('history.table.date')}</th>
            <th scope="col">{t('history.table.opponent')}</th>
            <th scope="col">{t('history.table.mode')}</th>
            <th scope="col">{t('history.table.result')}</th>
            <th scope="col">{t('history.table.moves')}</th>
            <th scope="col">{t('history.table.accuracy')}</th>
            <th scope="col">{t('history.table.rating')}</th>
          </tr>
        </thead>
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
    </div>
  );
};
