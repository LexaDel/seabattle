import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Typography } from '@/shared/ui';
import { MobileMenu } from '@/widgets/mobile-menu';
import { MainNav } from '@/widgets/navigation';
import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';

import { useServerHealth, useTheme } from '../../../lib';
import { APP_PATHS } from '../../../router';
import { ThemeToggle } from '../../ThemeToggle';
import { UserMenu } from '../UserMenu';
import { ServerStatusIndicator } from './ServerStatusIndicator';

import './Header.scss';

export const Header: FC = () => {
  const t = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, restoreError, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { isServerUnavailable: isHealthUnavailable } = useServerHealth();
  const [menuState, setMenuState] = useState({ isOpen: false, pathname: location.pathname });
  const isMenuOpen = menuState.isOpen && menuState.pathname === location.pathname;

  const closeMenu = () => setMenuState((state) => ({ ...state, isOpen: false }));
  const toggleMenu = () => setMenuState({ isOpen: !isMenuOpen, pathname: location.pathname });
  const isAuthPage =
    location.pathname === APP_PATHS.login ||
    location.pathname === APP_PATHS.signin ||
    location.pathname === APP_PATHS.verifyEmail ||
    location.pathname === APP_PATHS.resetPassword ||
    location.pathname === APP_PATHS.legacyAuth ||
    location.pathname === APP_PATHS.legacyRegister ||
    location.pathname === APP_PATHS.legacyForgotPassword;
  const isServerUnavailable = restoreError !== null || isHealthUnavailable;

  return (
    <header className="layout-header">
      <div className="layout-header__inner">
        <NavLink
          to={APP_PATHS.home}
          className="layout-header__brand"
          aria-label={t('app.brandAria')}
          onClick={closeMenu}
        >
          <span className="layout-header__brand-anchor" aria-hidden="true">
            ⚓
          </span>
          <Typography as="span" variant="h3" weight="bold" className="layout-header__brand-text">
            {t('app.brand')}
          </Typography>
        </NavLink>

        <div className="layout-header__menu">
          <nav className="layout-header__nav" aria-label={t('nav.main')}>
            <NavLink
              to={APP_PATHS.home}
              end
              className={({ isActive }) => `layout-header__nav-link${isActive ? ' is-active' : ''}`}
            >
              <Typography as="span" variant="small" weight="medium" color="inherit">
                {t('nav.play')}
              </Typography>
            </NavLink>
          </nav>

          <div className="layout-header__actions">
            <ServerStatusIndicator isServerUnavailable={isServerUnavailable} />
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>

        <div className="layout-header__mobile-actions">
          <ServerStatusIndicator isServerUnavailable={isServerUnavailable} />
          <button
            type="button"
            className="layout-header__menu-toggle"
            aria-label={t(isMenuOpen ? 'menu.close' : 'menu.open')}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            onClick={toggleMenu}
          >
            <span aria-hidden="true">{isMenuOpen ? '✕' : '☰'}</span>
          </button>
        </div>
      </div>

      <MobileMenu
        isOpen={isMenuOpen}
        onClose={closeMenu}
        navigation={<MainNav variant="mobile" onNavigate={closeMenu} />}
        profilePath={APP_PATHS.profile}
        loginPath={APP_PATHS.login}
        isAuthPage={isAuthPage}
        isServerUnavailable={isServerUnavailable}
        user={user ? { displayName: user.displayName, email: user.email } : null}
        theme={theme}
        onThemeChange={setTheme}
        onLogout={() => {
          void logout();
        }}
        onNavigate={(path) => {
          void navigate(path);
        }}
      />
    </header>
  );
};
