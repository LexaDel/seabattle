import type { FC } from 'react';

import { formatNumber, useI18n, useTranslation } from '@/shared/i18n';
import { Avatar, Button, Panel, Typography } from '@/shared/ui';
import { useId } from 'react';

import type { RatingMe } from '../../model';

import { formatRatingWinRate } from '../../model';

import './RatingMeCard.scss';

export interface RatingMeCardProps {
  me: RatingMe;
  displayName?: string;
  isOnCurrentPage: boolean;
  onGoToMyPage: () => void;
  onPlayOnline: () => void;
}

export const RatingMeCard: FC<RatingMeCardProps> = ({
  me,
  displayName,
  isOnCurrentPage,
  onGoToMyPage,
  onPlayOnline,
}) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const titleId = useId();

  if (!me.ranked || me.rank === null || me.rating === null) {
    return (
      <Panel className="rating-me" aria-labelledby={titleId}>
        <Typography as="h2" variant="h3" id={titleId}>
          {t('rating.me.title')}
        </Typography>
        <div className="rating-me__unranked">
          <Typography variant="body" weight="semibold">
            {t('rating.me.unrankedTitle')}
          </Typography>
          <Typography variant="small" color="secondary" className="rating-me__hint">
            {t('rating.me.unrankedHint')}
          </Typography>
        </div>
        <div className="rating-me__actions">
          <Button size="small" onClick={onPlayOnline}>
            {t('rating.playOnline')}
          </Button>
        </div>
      </Panel>
    );
  }

  return (
    <Panel className="rating-me" aria-labelledby={titleId}>
      <div className="rating-me__header">
        <Typography as="h2" variant="h3" id={titleId}>
          {t('rating.me.title')}
        </Typography>
        {displayName !== undefined && (
          <div className="rating-me__player">
            <Avatar size="sm" name={displayName} aria-hidden="true" />
            <Typography as="span" variant="body" weight="semibold" className="rating-me__name">
              {displayName}
            </Typography>
          </div>
        )}
      </div>

      <dl className="rating-me__stats">
        <div className="rating-me__stat">
          <Typography as="dt" variant="caption" color="secondary">
            {t('rating.me.rankLabel')}
          </Typography>
          <Typography as="dd" variant="h3" className="rating-me__value">
            {formatNumber(me.rank, locale)}
          </Typography>
        </div>
        <div className="rating-me__stat">
          <Typography as="dt" variant="caption" color="secondary">
            {t('rating.me.ratingLabel')}
          </Typography>
          <Typography as="dd" variant="h3" color="inherit" className="rating-me__value rating-me__value--rating">
            {formatNumber(me.rating, locale)}
          </Typography>
        </div>
        <div className="rating-me__stat">
          <Typography as="dt" variant="caption" color="secondary">
            {t('rating.me.matchesLabel')}
          </Typography>
          <Typography as="dd" variant="h3" className="rating-me__value">
            {formatNumber(me.matchesPlayed, locale)}
          </Typography>
        </div>
        <div className="rating-me__stat">
          <Typography as="dt" variant="caption" color="secondary">
            {t('rating.me.winsLabel')}
          </Typography>
          <Typography as="dd" variant="h3" className="rating-me__value">
            {formatNumber(me.wins, locale)}
          </Typography>
        </div>
        <div className="rating-me__stat">
          <Typography as="dt" variant="caption" color="secondary">
            {t('rating.me.winRateLabel')}
          </Typography>
          <Typography as="dd" variant="h3" className="rating-me__value">
            {formatRatingWinRate(me.wins, me.matchesPlayed, locale)}
          </Typography>
        </div>
      </dl>

      <div className="rating-me__footer">
        <Typography variant="small" color="secondary" className="rating-me__hint">
          {isOnCurrentPage ? t('rating.me.onPageHint') : t('rating.me.outsidePageHint', { rank: me.rank })}
        </Typography>
        {!isOnCurrentPage && (
          <Button size="small" variant="secondary" onClick={onGoToMyPage}>
            {t('rating.me.goToMyPage')}
          </Button>
        )}
      </div>
    </Panel>
  );
};
