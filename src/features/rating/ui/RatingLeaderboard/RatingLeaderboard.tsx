import type { FC } from 'react';

import { LeaderboardRow } from '@/entities/leaderboard';
import { formatNumber, useI18n, useTranslation } from '@/shared/i18n';
import { Avatar, Panel, VisuallyHidden } from '@/shared/ui';

import type { RatingRow } from '../../model';

import { formatRatingWinRate, getRankTone } from '../../model';

import './RatingLeaderboard.scss';

export interface RatingLeaderboardProps {
  rows: RatingRow[];
  currentUserId?: string;
}

export const RatingLeaderboard: FC<RatingLeaderboardProps> = ({ rows, currentUserId }) => {
  const t = useTranslation();
  const { locale } = useI18n();

  return (
    <Panel className="rating-leaderboard">
      <div className="rating-leaderboard__header" aria-hidden="true">
        <div className="rating-leaderboard__header-cell">#</div>
        <div className="rating-leaderboard__header-cell">{t('rating.table.player')}</div>
        <div className="rating-leaderboard__header-cell rating-leaderboard__hide-mobile">
          {t('rating.table.matches')}
        </div>
        <div className="rating-leaderboard__header-cell rating-leaderboard__hide-mobile">
          {t('rating.table.winRate')}
        </div>
        <div className="rating-leaderboard__header-cell">{t('rating.table.rating')}</div>
      </div>
      <div className="rating-leaderboard__list" role="list" aria-label={t('rating.table.label')}>
        {rows.map((row) => {
          const isMe = currentUserId !== undefined && currentUserId !== '' && row.userId === currentUserId;

          return (
            <LeaderboardRow
              key={row.userId}
              role="listitem"
              aria-current={isMe ? 'true' : undefined}
              isMe={isMe}
              rank={
                <>
                  <VisuallyHidden>{t('rating.table.rank')}: </VisuallyHidden>
                  {formatNumber(row.rank, locale)}
                </>
              }
              rankTone={getRankTone(row.rank)}
              player={<Avatar size="sm" name={row.displayName} aria-hidden="true" />}
              name={row.displayName}
              tag={isMe ? t('rating.you') : undefined}
              matches={
                <>
                  <VisuallyHidden>{t('rating.table.matches')}: </VisuallyHidden>
                  {formatNumber(row.matchesPlayed, locale)}
                </>
              }
              winRate={
                <>
                  <VisuallyHidden>{t('rating.table.winRate')}: </VisuallyHidden>
                  {formatRatingWinRate(row.wins, row.matchesPlayed, locale)}
                </>
              }
              rating={
                <>
                  <VisuallyHidden>{t('rating.table.rating')}: </VisuallyHidden>
                  {formatNumber(row.rating, locale)}
                </>
              }
            />
          );
        })}
      </div>
    </Panel>
  );
};
