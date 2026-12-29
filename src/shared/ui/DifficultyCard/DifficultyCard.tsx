import type { FC, ReactNode } from 'react';

import clsx from 'clsx';

import type { SelectionCardProps } from '../SelectionCard';

import { SelectionCard } from '../SelectionCard';

import './DifficultyCard.scss';

export interface DifficultyCardProps extends Omit<
  SelectionCardProps,
  'title' | 'description' | 'icon' | 'onClick' | 'onSelect'
> {
  value: string;
  title: string;
  description: ReactNode;
  icon: ReactNode;
  badge?: ReactNode;
  selected?: boolean;
  onChoose?: (value: string) => void;
}

export const DifficultyCard: FC<DifficultyCardProps> = ({
  value,
  title,
  description,
  icon,
  badge,
  selected = false,
  onChoose,
  className,
  ...props
}) => {
  const handleClick = () => {
    onChoose?.(value);
  };

  return (
    <SelectionCard
      {...props}
      className={clsx('ui-difficulty-card', className)}
      title={title}
      description={description}
      icon={icon}
      badge={badge}
      selected={selected}
      alignContent="center"
      onClick={handleClick}
    />
  );
};
