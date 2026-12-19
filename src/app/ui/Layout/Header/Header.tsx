import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { MobileMenu } from '@/widgets/mobile-menu';
import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';

import { Typography } from '@/shared/ui';

import { APP_PATHS } from '../../../router';
import { useTheme } from '../../../lib';
import { ThemeToggle } from '../../ThemeToggle';
import { UserMenu } from '../UserMenu';

import './Header.scss';

export const Header: FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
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

  return (
    <header className="layout-header">
      <div className="layout-header__inner">
        <NavLink
          to={APP_PATHS.home}
          className="layout-header__brand"
          aria-label="Морской бой - на главную"
          onClick={closeMenu}
        >
          <span className="layout-header__brand-anchor" aria-hidden="true">
            ⚓
          </span>
          <Typography as="span" variant="h3" weight="bold" className="layout-header__brand-text">
            Морской бой
          </Typography>
        </NavLink>

        <div className="layout-header__menu">
          <nav className="layout-header__nav" aria-label="Основная навигация">
            <NavLink
              to={APP_PATHS.home}
              end
              className={({ isActive }) => `layout-header__nav-link${isActive ? ' is-active' : ''}`}
            >
              <Typography as="span" variant="small" weight="medium" color="inherit">
                Играть
              </Typography>
            </NavLink>
          </nav>

          <div className="layout-header__actions">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>

        <button
          type="button"
          className="layout-header__menu-toggle"
          aria-label={isMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-menu"
          onClick={toggleMenu}
        >
          <span aria-hidden="true">{isMenuOpen ? '✕' : '☰'}</span>
        </button>
      </div>

      <MobileMenu
        isOpen={isMenuOpen}
        onClose={closeMenu}
        homePath={APP_PATHS.home}
        profilePath={APP_PATHS.profile}
        loginPath={APP_PATHS.login}
        isAuthPage={isAuthPage}
        user={user ? { displayName: user.displayName, email: user.email } : null}
        theme={theme}
        onThemeChange={setTheme}
        onLogout={() => {
          void logout();
        }}
        onNavigate={(path) => {
          navigate(path);
        }}
      />
    </header>
  );
};
