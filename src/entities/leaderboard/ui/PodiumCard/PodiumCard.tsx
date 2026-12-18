import type { FC, HTMLAttributes, ReactNode } from 'react';

import { Card } from '@/shared/ui';
import clsx from 'clsx';

import './PodiumCard.scss';

export interface PodiumCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  medal: ReactNode;
  avatar: ReactNode;
  name: ReactNode;
  rating: ReactNode;
  caption?: ReactNode;
  first?: boolean;
}

export const PodiumCard: FC<PodiumCardProps> = ({
  medal,
  avatar,
  name,
  rating,
  caption,
  first = false,
  className,
  ...props
}) => (
  <Card {...props} className={clsx('ui-podium-card', first && 'ui-podium-card--first', className)}>
    <div className="ui-podium-card__medal">{medal}</div>
    <div className="ui-podium-card__avatar">{avatar}</div>
    <div className="ui-podium-card__name">{name}</div>
    <div className="ui-podium-card__rating">{rating}</div>
    {caption !== undefined && <div className="ui-podium-card__caption">{caption}</div>}
  </Card>
);
