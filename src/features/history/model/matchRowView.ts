import type { Locale, Translate } from '@/shared/i18n';

import { formatNumber, formatPercent } from '@/shared/i18n';

import type { RatingTone } from './formatters';
import type { MatchModeView, MatchResultView, MatchSummary } from './types';

import { formatAiOpponentName, formatMatchDate, formatRatingDelta, getRatingTone } from './formatters';

export interface MatchRowView {
  id: string;
  mode: MatchModeView;
  modeLabel: string;
  opponentName: string;
  finishedAt: string;
  dateText: string;
  result: MatchResultView;
  resultLabel: string;
  forfeitLabel: string | null;
  shotsText: string;
  accuracyText: string;
  ratingText: string;
  ratingTone: RatingTone;
  detailsLabel: string;
}

export function getMatchRowView(match: MatchSummary, locale: Locale, t: Translate): MatchRowView {
  const dateText = formatMatchDate(match.finishedAt, locale);
  const opponentName = match.mode === 'AI' ? formatAiOpponentName(match.aiDifficulty, t) : match.opponent.displayName;

  return {
    id: match.id,
    mode: match.mode,
    modeLabel: match.mode === 'AI' ? t('history.mode.ai') : t('history.mode.online'),
    opponentName,
    finishedAt: match.finishedAt,
    dateText,
    result: match.result,
    resultLabel: match.result === 'win' ? t('history.result.win') : t('history.result.loss'),
    forfeitLabel: match.status === 'FORFEITED' ? t('history.status.forfeited') : null,
    shotsText: match.shots === null ? '—' : formatNumber(match.shots, locale),
    accuracyText: match.accuracy === null ? '—' : formatPercent(match.accuracy, locale),
    ratingText: match.rating === null ? '—' : formatRatingDelta(match.rating.delta),
    ratingTone: getRatingTone(match.rating),
    detailsLabel: t('history.match.detailsFor', { opponent: opponentName, date: dateText }),
  };
}
