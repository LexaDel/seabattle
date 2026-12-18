import type { FC } from 'react';

import { NavLink } from 'react-router';

import { APP_PATHS } from '../../../router';
import { ThemeToggle } from '../../ThemeToggle';
import { UserMenu } from '../UserMenu';

import './Header.scss';

export const Header: FC = () => (
  <header className="layout-header">
    <div className="layout-header__inner">
      <NavLink to={APP_PATHS.home} className="layout-header__brand" aria-label="Seabattle — на главную">
        <span className="layout-header__brand-mark" aria-hidden="true">
          ⚓
        </span>
        <span className="layout-header__brand-text">Seabattle</span>
      </NavLink>

      <nav className="layout-header__nav" aria-label="Основная навигация">
        <NavLink
          to={APP_PATHS.home}
          end
          className={({ isActive }) => `layout-header__nav-link${isActive ? ' is-active' : ''}`}
        >
          Играть
        </NavLink>
      </nav>

      <div className="layout-header__actions">
        <ThemeToggle />
        <UserMenu />
      </div>
    </div>
  </header>
);
