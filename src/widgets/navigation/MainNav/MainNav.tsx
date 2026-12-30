import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import clsx from 'clsx';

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
  const { user } = useAuth();
  const visibleItems = NAVIGATION_ITEMS.filter((item) => !item.requiresAuth || user !== null);

  return (
    <nav className={clsx('main-nav', `main-nav--${variant}`, className)} aria-label={t('nav.main')}>
      {visibleItems.map((item) => (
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
