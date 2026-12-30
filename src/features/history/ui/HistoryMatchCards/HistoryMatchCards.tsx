import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Badge, Button, Icon, Typography, VisuallyHidden } from '@/shared/ui';
import clsx from 'clsx';

import type { MatchRowView } from '../../model';
import type { HistoryMatchListProps } from '../types';

import '../historyShared.scss';
import './HistoryMatchCards.scss';

interface HistoryMatchCardProps {
  match: MatchRowView;
  isSelected: boolean;
  detailPanelId: string;
  onToggleMatch: (matchId: string) => void;
}

const HistoryMatchCard: FC<HistoryMatchCardProps> = ({ match, isSelected, detailPanelId, onToggleMatch }) => {
  const t = useTranslation();
  const handleToggle = () => {
    onToggleMatch(match.id);
  };

  return (
    <li className={clsx('history__card', isSelected && 'history__card--selected')}>
      <div className="history__card-header">
        <div className="history__card-identity">
          <Typography variant="body" weight="semibold" className="history__card-opponent">
            {match.opponentName}
          </Typography>
          <time className="history__date" dateTime={match.finishedAt}>
            {match.dateText}
          </time>
          <Typography variant="caption" color="muted">
            {match.modeLabel}
          </Typography>
        </div>
        <div className="history__card-result">
          <Badge variant={match.result}>{match.resultLabel}</Badge>
          {match.forfeitLabel !== null && <Badge variant="tag">{match.forfeitLabel}</Badge>}
        </div>
      </div>

      <dl className="history__card-stats">
        <div className="history__card-stat">
          <dt>
            <Typography as="span" variant="caption" color="muted">
              {t('history.table.moves')}
            </Typography>
          </dt>
          <dd>
            <Typography as="span" variant="mono">
              {match.shotsText}
            </Typography>
          </dd>
        </div>
        <div className="history__card-stat">
          <dt>
            <Typography as="span" variant="caption" color="muted">
              {t('history.table.accuracy')}
            </Typography>
          </dt>
          <dd>
            <Typography as="span" variant="mono">
              {match.accuracyText}
            </Typography>
          </dd>
        </div>
        <div className="history__card-stat">
          <dt>
            <Typography as="span" variant="caption" color="muted">
              {t('history.table.rating')}
            </Typography>
          </dt>
          <dd>
            <Typography as="span" variant="mono" className={clsx(`history__rating--${match.ratingTone}`)}>
              {match.ratingText}
            </Typography>
          </dd>
        </div>
      </dl>

      <Button
        size="small"
        variant="secondary"
        className="history__card-toggle"
        aria-expanded={isSelected}
        aria-controls={isSelected ? detailPanelId : undefined}
        icon={<Icon name={isSelected ? 'chevron-down' : 'chevron-right'} />}
        onClick={handleToggle}
      >
        {isSelected ? t('history.actions.hideDetails') : t('history.actions.showDetails')}
        <VisuallyHidden>{match.detailsLabel}</VisuallyHidden>
      </Button>
    </li>
  );
};

export const HistoryMatchCards: FC<HistoryMatchListProps> = ({
  matches,
  selectedMatchId,
  detailPanelId,
  onToggleMatch,
}) => {
  const t = useTranslation();

  return (
    <ul className="history__cards" aria-label={t('history.table.label')}>
      {matches.map((match) => (
        <HistoryMatchCard
          key={match.id}
          match={match}
          isSelected={selectedMatchId === match.id}
          detailPanelId={detailPanelId}
          onToggleMatch={onToggleMatch}
        />
      ))}
    </ul>
  );
};
