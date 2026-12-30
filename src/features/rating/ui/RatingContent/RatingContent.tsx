import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Button, Typography } from '@/shared/ui';
import { useState } from 'react';

import { useRatingQuery } from '../../api';
import { RATING_PAGE_LIMIT, getPageForRank, isCurrentUserOnPage, splitLeaderboardItems } from '../../model';
import { RatingError } from '../RatingError';
import { RatingLeaderboard } from '../RatingLeaderboard';
import { RatingMeCard } from '../RatingMeCard';
import { RatingPagination } from '../RatingPagination';
import { RatingPodium } from '../RatingPodium';

import './RatingContent.scss';

export interface RatingContentProps {
  onPlayOnline: () => void;
}

export const RatingContent: FC<RatingContentProps> = ({ onPlayOnline }) => {
  const t = useTranslation();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [scrollToMeToken, setScrollToMeToken] = useState(0);
  const { data, error, isLoading, refetch } = useRatingQuery({ page, limit: RATING_PAGE_LIMIT });

  const handleRetry = () => {
    void refetch();
  };

  const handlePageChange = (nextPage: number) => {
    setScrollToMeToken(0);
    setPage(nextPage);
  };

  const handleFirstPage = () => {
    handlePageChange(1);
  };

  if (isLoading) {
    return (
      <div className="rating-content">
        <Typography role="status">{t('rating.loading')}</Typography>
      </div>
    );
  }

  if (error !== null) {
    return (
      <div className="rating-content">
        <RatingError error={error} onRetry={handleRetry} />
      </div>
    );
  }

  if (data === undefined) {
    return null;
  }

  const { items, me, pagination } = data;
  const currentUserId = user?.id;

  if (pagination.total === 0) {
    return (
      <div className="rating-content">
        <div className="rating-content__empty">
          <Typography variant="body" color="secondary">
            {t('rating.empty')}
          </Typography>
          <Button onClick={onPlayOnline}>{t('rating.playOnline')}</Button>
        </div>
      </div>
    );
  }

  const { podium, rows } = splitLeaderboardItems(items, page);
  const meOnCurrentPage = isCurrentUserOnPage(items, currentUserId);
  const paginationFooter =
    pagination.totalPages > 1 ? (
      <RatingPagination page={page} totalPages={pagination.totalPages} onPageChange={handlePageChange} />
    ) : undefined;

  const handleGoToMyPage = () => {
    if (me.rank !== null) {
      const targetPage = getPageForRank(me.rank, RATING_PAGE_LIMIT);
      setScrollToMeToken((token) => token + 1);
      setPage(targetPage);
    }
  };

  return (
    <div className="rating-content">
      <RatingMeCard
        me={me}
        displayName={user?.displayName}
        isOnCurrentPage={meOnCurrentPage}
        onGoToMyPage={handleGoToMyPage}
        onPlayOnline={onPlayOnline}
      />

      {podium.length > 0 && <RatingPodium items={podium} currentUserId={currentUserId} />}

      {items.length === 0 ? (
        <div className="rating-content__empty">
          <Typography variant="body" color="secondary">
            {t('rating.emptyPage')}
          </Typography>
          <Button size="small" variant="secondary" onClick={handleFirstPage}>
            {t('rating.backToFirstPage')}
          </Button>
        </div>
      ) : (
        <div className="rating-content__results">
          <Typography variant="small" color="secondary">
            {t('rating.summary', { total: pagination.total })}
          </Typography>
          {rows.length > 0 && (
            <RatingLeaderboard
              rows={rows}
              currentUserId={currentUserId}
              page={page}
              scrollToMeToken={scrollToMeToken}
              footer={paginationFooter}
            />
          )}
        </div>
      )}
    </div>
  );
};
