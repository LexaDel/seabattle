import type { FC, ReactNode } from 'react';

import type { SelectionCardProps } from '../SelectionCard';

import { SelectionCard } from '../SelectionCard';

export interface ModeCardProps extends Omit<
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

export const ModeCard: FC<ModeCardProps> = ({
  value,
  title,
  description,
  icon,
  badge,
  selected = false,
  onChoose,
  ...props
}) => {
  const handleClick = () => {
    onChoose?.(value);
  };

  return (
    <SelectionCard
      {...props}
      title={title}
      description={description}
      icon={icon}
      badge={badge}
      selected={selected}
      onClick={handleClick}
    />
  );
};
