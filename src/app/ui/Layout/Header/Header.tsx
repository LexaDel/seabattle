import type { FC } from 'react';

import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';

import { Typography } from '@/shared/ui';

import { APP_PATHS } from '../../../router';
import { ThemeToggle } from '../../ThemeToggle';
import { UserMenu } from '../UserMenu';

import './Header.scss';

export const Header: FC = () => {
  const location = useLocation();
  const [menuState, setMenuState] = useState({ isOpen: false, pathname: location.pathname });
  const isMenuOpen = menuState.isOpen && menuState.pathname === location.pathname;

  const closeMenu = () => setMenuState((state) => ({ ...state, isOpen: false }));
  const toggleMenu = () => setMenuState({ isOpen: !isMenuOpen, pathname: location.pathname });

  return (
    <header className="layout-header">
      <div className="layout-header__inner">
        <NavLink
          to={APP_PATHS.home}
          className="layout-header__brand"
          aria-label="Морской бой — на главную"
          onClick={closeMenu}
        >
          <span className="layout-header__brand-anchor" aria-hidden="true">
            ⚓
          </span>
          <Typography as="span" variant="h3" weight="bold" className="layout-header__brand-text">
            Морской бой
          </Typography>
        </NavLink>

        <button
          type="button"
          className="layout-header__menu-toggle"
          aria-label={isMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={isMenuOpen}
          aria-controls="layout-header-menu"
          onClick={toggleMenu}
        >
          <span aria-hidden="true">{isMenuOpen ? '✕' : '☰'}</span>
        </button>

        <div
          id="layout-header-menu"
          className={`layout-header__menu${isMenuOpen ? ' is-open' : ''}`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              closeMenu();
              (event.currentTarget.previousElementSibling as HTMLButtonElement | null)?.focus();
            }
          }}
        >
          <nav className="layout-header__nav" aria-label="Основная навигация">
            <NavLink
              to={APP_PATHS.home}
              end
              className={({ isActive }) => `layout-header__nav-link${isActive ? ' is-active' : ''}`}
              onClick={closeMenu}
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
      </div>
    </header>
  );
};
