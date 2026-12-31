import type { FC } from 'react';

import { PodiumCard } from '@/entities/leaderboard';
import { formatNumber, useI18n, useTranslation } from '@/shared/i18n';
import { Avatar, Badge, VisuallyHidden } from '@/shared/ui';
import clsx from 'clsx';

import type { RatingRow } from '../../model';

import { formatRatingWinRate, getPodiumMedal } from '../../model';

import './RatingPodium.scss';

export interface RatingPodiumProps {
  items: RatingRow[];
  currentUserId?: string;
}

export const RatingPodium: FC<RatingPodiumProps> = ({ items, currentUserId }) => {
  const t = useTranslation();
  const { locale } = useI18n();

  return (
    <div className="rating-podium" role="list" aria-label={t('rating.podium.label')}>
      {items.map((item) => {
        const isMe = currentUserId !== undefined && currentUserId !== '' && item.userId === currentUserId;
        const medal = (
          <>
            <span aria-hidden="true">{getPodiumMedal(item.rank)}</span>
            <VisuallyHidden>{t('rating.podium.place', { rank: item.rank })}</VisuallyHidden>
          </>
        );

        return (
          <div
            key={item.userId}
            role="listitem"
            className={clsx('rating-podium__item', `rating-podium__item--rank-${item.rank}`)}
          >
            <PodiumCard
              className="rating-podium__card"
              first={item.rank === 1}
              medal={medal}
              avatar={<Avatar size="lg" name={item.displayName} aria-hidden="true" />}
              name={
                <span className="rating-podium__name">
                  <span>{item.displayName}</span>
                  {isMe && <Badge variant="tag">{t('rating.you')}</Badge>}
                </span>
              }
              rating={formatNumber(item.rating, locale)}
              caption={t('rating.podium.caption', {
                matches: item.matchesPlayed,
                wins: item.wins,
                winRate: formatRatingWinRate(item.wins, item.matchesPlayed, locale),
              })}
            />
          </div>
        );
      })}
    </div>
  );
};
