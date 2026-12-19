import type { FC } from 'react';

import { useState } from 'react';
import { NavLink } from 'react-router';

import { APP_PATHS } from '../../../router';
import { ThemeToggle } from '../../ThemeToggle';
import { UserMenu } from '../UserMenu';

import './Header.scss';

export const Header: FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="layout-header">
      <div className="layout-header__inner">
        <NavLink
          to={APP_PATHS.home}
          className="layout-header__brand"
          aria-label="Seabattle — на главную"
          onClick={closeMenu}
        >
          <span className="layout-header__brand-mark" aria-hidden="true">
            ⚓
          </span>
          <span className="layout-header__brand-text">Морской бой</span>
        </NavLink>

        <button
          type="button"
          className="layout-header__menu-toggle"
          aria-label={isMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={isMenuOpen}
          aria-controls="layout-header-menu"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{isMenuOpen ? '✕' : '☰'}</span>
        </button>

        <div id="layout-header-menu" className={`layout-header__menu${isMenuOpen ? ' is-open' : ''}`}>
          <nav className="layout-header__nav" aria-label="Основная навигация">
            <NavLink
              to={APP_PATHS.home}
              end
              className={({ isActive }) => `layout-header__nav-link${isActive ? ' is-active' : ''}`}
              onClick={closeMenu}
            >
              Играть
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
