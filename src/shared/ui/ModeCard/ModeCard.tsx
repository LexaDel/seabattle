import type { ButtonHTMLAttributes, FC, ReactNode } from 'react';

import clsx from 'clsx';

import './ModeCard.scss';

export interface ModeCardProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  selected?: boolean;
}

export const ModeCard: FC<ModeCardProps> = ({
  icon,
  title,
  description,
  badge,
  selected = false,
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
    className={clsx('ui-mode-card', selected && 'ui-mode-card--selected', className)}
  >
    {icon !== undefined && <div className="ui-mode-card__icon">{icon}</div>}
    <div className="ui-mode-card__title">{title}</div>
    {description !== undefined && <p className="ui-mode-card__desc">{description}</p>}
    {badge !== undefined && <span className="ui-mode-card__badge">{badge}</span>}
  </button>
);
