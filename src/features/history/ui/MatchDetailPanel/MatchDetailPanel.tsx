import type { FC } from 'react';

import { Field } from '@/entities/field';
import { formatNumber, formatPercent, useI18n, useTranslation } from '@/shared/i18n';
import { Badge, Modal, ModalHeader, Typography } from '@/shared/ui';
import clsx from 'clsx';
import { useId } from 'react';

import type { BoardView, MatchParticipantBlock } from '../../model';

import { useMatchDetailQuery } from '../../api';
import {
  boardViewToRows,
  formatAiOpponentName,
  formatDuration,
  formatMatchDate,
  formatRatingDelta,
  getBoardSummary,
  getRatingTone,
} from '../../model';
import { HistoryError } from '../HistoryError';

import '../historyShared.scss';
import './MatchDetailPanel.scss';

const SHIP_SIZES = ['1', '2', '3', '4'] as const;

interface ParticipantStatsProps {
  block: MatchParticipantBlock;
  isYou: boolean;
  displayName?: string;
  ratingUnavailableText?: string;
}

const ParticipantStats: FC<ParticipantStatsProps> = ({ block, isYou, displayName, ratingUnavailableText }) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const participantName = displayName ?? block.displayName;
  const shots = block.dataAvailability.shots ? block.shots : null;
  const hits = block.dataAvailability.shots ? block.hits : null;
  const misses = block.dataAvailability.shots ? block.misses : null;
  const accuracy = block.dataAvailability.shots ? block.accuracy : null;
  const shipStats = block.dataAvailability.shipStats ? block.shipStats : null;
  const rating = block.dataAvailability.rating ? block.rating : null;

  return (
    <div className="history__participant">
      <div className="history__participant-head">
        <Typography variant="body" weight="semibold">
          {participantName}
        </Typography>
        {isYou && <Badge variant="tag">{t('history.detail.you')}</Badge>}
      </div>

      {shots !== null && hits !== null && misses !== null && accuracy !== null ? (
        <dl className="history__participant-stats">
          <div className="history__participant-stat">
            <dt>
              <Typography as="span" variant="caption" color="muted">
                {t('history.table.moves')}
              </Typography>
            </dt>
            <dd>
              <Typography as="span" variant="mono">
                {formatNumber(shots, locale)}
              </Typography>
            </dd>
          </div>
          <div className="history__participant-stat">
            <dt>
              <Typography as="span" variant="caption" color="muted">
                {t('history.detail.hits')}
              </Typography>
            </dt>
            <dd>
              <Typography as="span" variant="mono">
                {formatNumber(hits, locale)}
              </Typography>
            </dd>
          </div>
          <div className="history__participant-stat">
            <dt>
              <Typography as="span" variant="caption" color="muted">
                {t('history.detail.misses')}
              </Typography>
            </dt>
            <dd>
              <Typography as="span" variant="mono">
                {formatNumber(misses, locale)}
              </Typography>
            </dd>
          </div>
          <div className="history__participant-stat">
            <dt>
              <Typography as="span" variant="caption" color="muted">
                {t('history.table.accuracy')}
              </Typography>
            </dt>
            <dd>
              <Typography as="span" variant="mono">
                {formatPercent(accuracy, locale)}
              </Typography>
            </dd>
          </div>
        </dl>
      ) : (
        <Typography variant="caption" color="muted">
          {t('history.detail.statsUnavailable')}
        </Typography>
      )}

      <div className="history__participant-section">
        <Typography variant="caption" color="muted">
          {t('history.table.rating')}
        </Typography>
        {rating !== null ? (
          <div className="history__participant-rating">
            <Typography as="span" variant="mono" className={clsx(`history__rating--${getRatingTone(rating)}`)}>
              {formatRatingDelta(rating.delta)}
            </Typography>
            <Typography as="span" variant="caption" color="muted">
              {t('history.detail.ratingBeforeAfter', { before: rating.before, after: rating.after })}
            </Typography>
          </div>
        ) : (
          <Typography variant="caption" color="muted">
            {ratingUnavailableText ?? t('history.detail.ratingUnavailable')}
          </Typography>
        )}
      </div>

      <div className="history__participant-section">
        <Typography variant="caption" color="muted">
          {t('history.detail.shipStats')}
        </Typography>
        {shipStats !== null ? (
          <ul className="history__ship-stats">
            {SHIP_SIZES.map((size) => (
              <li key={size}>
                <Typography as="span" variant="small">
                  {t('history.detail.shipSize', { size: Number(size), count: shipStats[size] })}
                </Typography>
              </li>
            ))}
          </ul>
        ) : (
          <Typography variant="caption" color="muted">
            {t('history.detail.shipStatsUnavailable')}
          </Typography>
        )}
      </div>
    </div>
  );
};

interface DetailBoardProps {
  board: BoardView | null;
  title: string;
}

const DetailBoard: FC<DetailBoardProps> = ({ board, title }) => {
  const t = useTranslation();
  const summary = board === null ? null : getBoardSummary(board);

  return (
    <div className="history__board">
      <Typography as="h3" variant="small" weight="semibold" className="history__board-title">
        {title}
      </Typography>
      {board === null || summary === null ? (
        <Typography variant="caption" color="muted">
          {t('history.detail.boardsUnavailable')}
        </Typography>
      ) : (
        <>
          <Field field={boardViewToRows(board)} showShips playerID="history" />
          <Typography variant="caption" color="muted" className="history__board-caption">
            {t('history.detail.boardSummary', {
              hits: summary.hits,
              misses: summary.misses,
              sunk: summary.sunk,
            })}
          </Typography>
        </>
      )}
    </div>
  );
};

export interface MatchDetailPanelProps {
  matchId: string;
  panelId: string;
  onClose: () => void;
}

export const MatchDetailPanel: FC<MatchDetailPanelProps> = ({ matchId, panelId, onClose }) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const titleId = useId();
  const { data, error, isLoading, refetch } = useMatchDetailQuery(matchId);

  const handleRetry = () => {
    void refetch();
  };
  const resultLabel =
    data === undefined ? null : data.result === 'win' ? t('history.result.win') : t('history.result.loss');
  const shotsText = data?.shots == null ? '—' : formatNumber(data.shots, locale);
  const accuracyText = data?.accuracy == null ? '—' : formatPercent(data.accuracy, locale);
  const durationText = data?.durationSec == null ? '—' : formatDuration(data.durationSec);
  const opponentDisplayName =
    data === undefined
      ? ''
      : data.mode === 'AI'
        ? formatAiOpponentName(data.aiDifficulty, t)
        : data.opponent.displayName;

  return (
    <Modal
      className="history-detail-modal__backdrop"
      dialogClassName="history-detail-modal"
      ariaLabelledBy={titleId}
      onClose={onClose}
      showCloseButton
      closeButtonLabel={t('common.close')}
    >
      <div className="history-detail-modal__header">
        <ModalHeader title={t('history.detail.title')} id={titleId} hasCloseButton />
      </div>

      <div id={panelId} className="history-detail-modal__body" tabIndex={0}>
        {isLoading && <Typography role="status">{t('history.detail.loading')}</Typography>}

        {error !== null && <HistoryError error={error} onRetry={handleRetry} />}

        {data !== undefined && (
          <>
            <div className="history__detail-stats">
              <div className="history__detail-stat">
                <Typography variant="caption" color="muted">
                  {t('history.table.opponent')}
                </Typography>
                <Typography variant="body" weight="semibold">
                  {opponentDisplayName}
                </Typography>
              </div>
              <div className="history__detail-stat">
                <Typography variant="caption" color="muted">
                  {t('history.table.result')}
                </Typography>
                <div className="history__detail-result">
                  <Badge variant={data.result}>{resultLabel}</Badge>
                  {data.status === 'FORFEITED' && <Badge variant="tag">{t('history.status.forfeited')}</Badge>}
                </div>
              </div>
              <div className="history__detail-stat">
                <Typography variant="caption" color="muted">
                  {t('history.table.date')}
                </Typography>
                <Typography as="span" variant="small">
                  <time dateTime={data.finishedAt}>{formatMatchDate(data.finishedAt, locale)}</time>
                </Typography>
              </div>
              <div className="history__detail-stat">
                <Typography variant="caption" color="muted">
                  {t('history.detail.duration')}
                </Typography>
                <Typography as="span" variant="mono">
                  {durationText}
                </Typography>
              </div>
              <div className="history__detail-stat">
                <Typography variant="caption" color="muted">
                  {t('history.table.moves')}
                </Typography>
                <Typography as="span" variant="mono">
                  {shotsText}
                </Typography>
              </div>
              <div className="history__detail-stat">
                <Typography variant="caption" color="muted">
                  {t('history.table.accuracy')}
                </Typography>
                <Typography as="span" variant="mono">
                  {accuracyText}
                </Typography>
              </div>
            </div>

            <div className="history__participants">
              <Typography as="h3" variant="small" weight="semibold" className="history__section-title">
                {t('history.detail.participants')}
              </Typography>
              <div className="history__participants-grid">
                <ParticipantStats
                  block={data.you}
                  isYou
                  ratingUnavailableText={data.mode === 'AI' ? t('history.detail.ratingNotAwarded') : undefined}
                />
                <ParticipantStats
                  block={data.opponent}
                  isYou={false}
                  displayName={opponentDisplayName}
                  ratingUnavailableText={data.mode === 'AI' ? t('history.detail.ratingNotAwarded') : undefined}
                />
              </div>
            </div>

            <div className="history__boards">
              <DetailBoard board={data.boards.own} title={t('history.detail.ownBoard')} />
              <DetailBoard board={data.boards.opponent} title={t('history.detail.opponentBoard')} />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
