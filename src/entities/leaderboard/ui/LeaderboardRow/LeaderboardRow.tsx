import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './LeaderboardRow.scss';

export interface LeaderboardRowProps extends HTMLAttributes<HTMLDivElement> {
  rank: ReactNode;
  rankTone?: '1' | '2' | '3' | 'default';
  player: ReactNode;
  name: ReactNode;
  tag?: ReactNode;
  matches?: ReactNode;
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
  winRate,
  rating,
  streak,
  isMe = false,
  className,
  ...props
}) => (
  <div {...props} className={clsx('ui-leaderboard-row', isMe && 'ui-leaderboard-row--me', className)}>
    <div
      className={clsx('ui-leaderboard-row__rank', rankTone !== 'default' && `ui-leaderboard-row__rank--${rankTone}`)}
    >
      {rank}
    </div>
    <div className="ui-leaderboard-row__player">
      <div className="ui-leaderboard-row__avatar">{player}</div>
      <div>
        <div className="ui-leaderboard-row__name">{name}</div>
        {tag !== undefined && <div className="ui-leaderboard-row__status">{tag}</div>}
      </div>
    </div>
    <div className="ui-leaderboard-row__stat ui-leaderboard-row__stat--muted ui-leaderboard-row__hide-mobile">
      {matches}
    </div>
    <div className="ui-leaderboard-row__stat ui-leaderboard-row__stat--win ui-leaderboard-row__hide-mobile">
      {winRate}
    </div>
    <div className={clsx('ui-leaderboard-row__stat', isMe && 'ui-leaderboard-row__stat--me')}>{rating}</div>
    <div className="ui-leaderboard-row__stat ui-leaderboard-row__stat--muted ui-leaderboard-row__hide-tablet">
      {streak}
    </div>
  </div>
);
