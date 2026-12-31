import type { FC, HTMLAttributes, ReactNode } from 'react';

import { Typography } from '@/shared/ui';
import clsx from 'clsx';

import './LeaderboardRow.scss';

export interface LeaderboardRowProps extends HTMLAttributes<HTMLDivElement> {
  rank: ReactNode;
  rankTone?: '1' | '2' | '3' | 'default';
  player: ReactNode;
  name: ReactNode;
  tag?: ReactNode;
  matches?: ReactNode;
  wins?: ReactNode;
  winRate?: ReactNode;
  rating: ReactNode;
  streak?: ReactNode;
  isMe?: boolean;
}

export const LeaderboardRow: FC<LeaderboardRowProps> = ({
  rank,
  rankTone = 'default',
  player,
  name,
  tag,
  matches,
  wins,
  winRate,
  rating,
  streak,
  isMe = false,
  className,
  ...props
}) => (
  <div
    {...props}
    className={clsx(
      'ui-leaderboard-row',
      isMe && 'ui-leaderboard-row--me',
      streak !== undefined && 'ui-leaderboard-row--with-streak',
      className,
    )}
  >
    <Typography
      as="div"
      variant="h3"
      color={rankTone === 'default' ? 'secondary' : 'inherit'}
      className={clsx('ui-leaderboard-row__rank', rankTone !== 'default' && `ui-leaderboard-row__rank--${rankTone}`)}
    >
      {rank}
    </Typography>
    <div className="ui-leaderboard-row__player">
      <div className="ui-leaderboard-row__avatar">{player}</div>
      <div className="ui-leaderboard-row__info">
        <Typography as="div" variant="small" weight="medium" className="ui-leaderboard-row__name">
          {name}
        </Typography>
        {tag !== undefined && (
          <Typography as="div" variant="caption" className="ui-leaderboard-row__status">
            {tag}
          </Typography>
        )}
      </div>
    </div>
    {matches !== undefined && (
      <Typography
        as="div"
        variant="mono"
        color="secondary"
        className="ui-leaderboard-row__stat ui-leaderboard-row__hide-mobile"
      >
        {matches}
      </Typography>
    )}
    {wins !== undefined && (
      <Typography
        as="div"
        variant="mono"
        color="secondary"
        className="ui-leaderboard-row__stat ui-leaderboard-row__hide-mobile"
      >
        {wins}
      </Typography>
    )}
    {winRate !== undefined && (
      <Typography
        as="div"
        variant="mono"
        color="inherit"
        className="ui-leaderboard-row__stat ui-leaderboard-row__stat--win ui-leaderboard-row__hide-mobile"
      >
        {winRate}
      </Typography>
    )}
    <Typography
      as="div"
      variant="mono"
      color={isMe ? 'inherit' : 'primary'}
      className={clsx('ui-leaderboard-row__stat', isMe && 'ui-leaderboard-row__stat--me')}
    >
      {rating}
    </Typography>
    {streak !== undefined && (
      <Typography
        as="div"
        variant="mono"
        color="secondary"
        className="ui-leaderboard-row__stat ui-leaderboard-row__hide-tablet"
      >
        {streak}
      </Typography>
    )}
  </div>
);
