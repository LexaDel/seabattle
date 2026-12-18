import type { ButtonHTMLAttributes, FC, ReactNode } from 'react';

import clsx from 'clsx';

import './SelectionCard.scss';

export interface SelectionCardProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  selected?: boolean;
  alignContent?: 'start' | 'center';
}

export const SelectionCard: FC<SelectionCardProps> = ({
  icon,
  title,
  description,
  badge,
  selected = false,
  alignContent = 'start',
  className,
  type = 'button',
  disabled,
  ...props
}) => (
  <button
    {...props}
    type={type}
    disabled={disabled}
    aria-pressed={selected}
    className={clsx(
      'ui-selection-card',
      alignContent === 'center' && 'ui-selection-card--center',
      selected && 'ui-selection-card--selected',
      className,
    )}
  >
    {icon !== undefined && <div className="ui-selection-card__icon">{icon}</div>}
    <div className="ui-selection-card__title">{title}</div>
    {description !== undefined && <p className="ui-selection-card__desc">{description}</p>}
    {badge !== undefined && <span className="ui-selection-card__badge">{badge}</span>}
  </button>
);
