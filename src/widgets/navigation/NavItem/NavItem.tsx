import type { MessageKey } from '@/shared/i18n';
import type { IconName } from '@/shared/ui';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';
import clsx from 'clsx';
import { NavLink } from 'react-router';

import './NavItem.scss';

export interface NavItemProps {
  path: string;
  labelKey: MessageKey;
  iconName: IconName;
  variant?: 'desktop' | 'mobile';
  onNavigate?: () => void;
}

export const NavItem: FC<NavItemProps> = ({ path, labelKey, iconName, variant = 'desktop', onNavigate }) => {
  const t = useTranslation();
  const className = ({ isActive }: { isActive: boolean }) =>
    clsx('nav-item', `nav-item--${variant}`, isActive && 'nav-item--active');

  return (
    <NavLink to={path} end={path === '/'} className={className} onClick={onNavigate}>
      <Icon name={iconName} size="sm" className="nav-item__icon" />
      <span className="nav-item__label">{t(labelKey)}</span>
    </NavLink>
  );
};
