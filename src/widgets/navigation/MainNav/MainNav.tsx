import type { FC } from 'react';

import clsx from 'clsx';

import { useTranslation } from '@/shared/i18n';

import { NavItem } from '../NavItem';
import { NAVIGATION_ITEMS } from './navigation.config';

import './MainNav.scss';

export interface MainNavProps {
  variant?: 'desktop' | 'mobile';
  className?: string;
  onNavigate?: () => void;
}

export const MainNav: FC<MainNavProps> = ({ variant = 'desktop', className, onNavigate }) => {
  const t = useTranslation();

  return (
    <nav className={clsx('main-nav', `main-nav--${variant}`, className)} aria-label={t('nav.main')}>
      {NAVIGATION_ITEMS.map((item) => (
        <NavItem
          key={item.key}
          path={item.path}
          labelKey={item.labelKey}
          iconName={item.iconName}
          variant={variant}
          onNavigate={onNavigate}
        />
      ))}
    </nav>
  );
};
