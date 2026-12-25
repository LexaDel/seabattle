import type { ThemeValue } from '@/features/theme';
import type { FC, ReactNode } from 'react';

import { MobileLanguageSwitcher } from '@/features/i18n';
import { ThemeSegmentedControl } from '@/features/theme';
import { useTranslation } from '@/shared/i18n';
import { Typography } from '@/shared/ui';
import { useRef } from 'react';

import { MobileMenuHeader } from './MobileMenuHeader';
import { MobileMenuProfileCard } from './MobileMenuProfileCard';
import { useMobileMenuEffects } from './useMobileMenuEffects';

import './MobileMenu.scss';

export interface MobileMenuUser {
  displayName: string;
  email?: string;
}

export interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  navigation: ReactNode;
  profilePath: string;
  loginPath: string;
  isAuthPage: boolean;
  isServerUnavailable?: boolean;
  user: MobileMenuUser | null;
  theme: ThemeValue;
  onThemeChange: (theme: ThemeValue) => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
}

export const MobileMenu: FC<MobileMenuProps> = ({
  isOpen,
  onClose,
  navigation,
  profilePath,
  loginPath,
  isAuthPage,
  isServerUnavailable = false,
  user,
  theme,
  onThemeChange,
  onLogout,
  onNavigate,
}) => {
  const t = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);

  useMobileMenuEffects(isOpen, onClose, panelRef);

  if (!isOpen) {
    return null;
  }

  const handleProfileOpen = () => {
    onNavigate(profilePath);
    onClose();
  };

  const handleLogout = () => {
    onLogout();
    onClose();
  };

  const handleLogin = () => {
    onNavigate(loginPath);
    onClose();
  };

  return (
    <div className="mobile-menu mobile-menu--open">
      <div className="mobile-menu__overlay" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="mobile-menu__panel"
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label={t('menu.title')}
        tabIndex={-1}
      >
        <MobileMenuHeader onClose={onClose} />

        <div className="mobile-menu__body">
          <div className="mobile-menu__nav">{navigation}</div>

          <div className="mobile-menu__divider" />

          <div className="mobile-menu__settings">
            <Typography as="p" variant="caption" color="muted" className="mobile-menu__section-label">
              {t('menu.section.settings')}
            </Typography>
            <div className="mobile-menu__setting-row">
              <span className="mobile-menu__setting-label">{t('menu.section.theme')}</span>
              <ThemeSegmentedControl theme={theme} onChange={onThemeChange} size="sm" />
            </div>
            <MobileLanguageSwitcher />
          </div>
        </div>

        <footer className="mobile-menu__footer">
          {user ? (
            <MobileMenuProfileCard
              displayName={user.displayName}
              email={user.email}
              onOpenProfile={handleProfileOpen}
              onLogout={handleLogout}
            />
          ) : !isAuthPage ? (
            <button
              type="button"
              className="mobile-menu__login"
              disabled={isServerUnavailable}
              title={isServerUnavailable ? t('server.unavailable') : undefined}
              onClick={handleLogin}
            >
              {t('menu.login')}
            </button>
          ) : null}
        </footer>
      </div>
    </div>
  );
};
