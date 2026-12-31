import type { TableHeaderColumn } from '@/shared/ui';
import type { FC, ReactNode } from 'react';

import { LeaderboardRow } from '@/entities/leaderboard';
import { formatNumber, useI18n, useTranslation } from '@/shared/i18n';
import { Avatar, Table, TableHeader, VisuallyHidden } from '@/shared/ui';
import { useEffect, useRef } from 'react';

import type { RatingRow } from '../../model';

import { formatRatingWinRate, getRankTone } from '../../model';

import './RatingLeaderboard.scss';

export interface RatingLeaderboardProps {
  rows: RatingRow[];
  currentUserId?: string;
  page?: number;
  scrollToMeToken?: number;
  isRefreshing?: boolean;
  footer?: ReactNode;
}

export const RatingLeaderboard: FC<RatingLeaderboardProps> = ({
  rows,
  currentUserId,
  page = 1,
  scrollToMeToken = 0,
  isRefreshing = false,
  footer,
}) => {
  const t = useTranslation();
  const { locale } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollToMeToken <= 0) return;

    const hasMeInRows = currentUserId !== undefined && rows.some((row) => row.userId === currentUserId);
    if (!hasMeInRows) return;

    const scroller = scrollRef.current;
    if (!scroller) return;

    const meRow = scroller.querySelector<HTMLElement>('.ui-leaderboard-row--me');
    if (!meRow) return;

    const header = scroller.querySelector<HTMLElement>('.rating-leaderboard__header');
    const headerHeight = header?.offsetHeight ?? 0;
    const offsetTop =
      meRow.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - headerHeight;
    scroller.scrollTop = Math.max(0, offsetTop - (scroller.clientHeight - headerHeight) / 2 + meRow.clientHeight / 2);
  }, [rows, scrollToMeToken, currentUserId]);

  const columns: TableHeaderColumn[] = [
    { key: 'rank', label: '#' },
    { key: 'player', label: t('rating.table.player') },
    { key: 'matches', label: t('rating.table.matches'), hideOnMobile: true },
    { key: 'wins', label: t('rating.table.wins'), hideOnMobile: true },
    { key: 'winRate', label: t('rating.table.winRate'), hideOnMobile: true },
    { key: 'rating', label: t('rating.table.rating') },
  ];

  return (
    <Table
      ref={scrollRef}
      className="rating-leaderboard"
      label={t('rating.table.label')}
      resetScrollKey={page}
      footer={footer}
      aria-busy={isRefreshing || undefined}
    >
      <TableHeader layout="grid" className="rating-leaderboard__header" columns={columns} />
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
              wins={
                <>
                  <VisuallyHidden>{t('rating.table.wins')}: </VisuallyHidden>
                  {formatNumber(row.wins, locale)}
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
    </Table>
  );
};
