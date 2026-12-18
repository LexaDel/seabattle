import type { FC } from 'react';

import { NavLink } from 'react-router';

import { APP_PATHS } from '../../../router';
import { ThemeToggle } from '../../ThemeToggle';
import { UserMenu } from '../UserMenu';

import './Header.scss';

export const Header: FC = () => (
  <header className="layout-header">
    <div className="layout-header-inner">
      <div className="layout-brand">Seabattle</div>

      <nav className="layout-nav" aria-label="Основное меню">
        <NavLink to={APP_PATHS.home} end className={({ isActive }) => `layout-nav-link${isActive ? ' is-active' : ''}`}>
          Играть
        </NavLink>
      </nav>

      <div className="layout-header-actions">
        <ThemeToggle />
        <UserMenu />
      </div>
    </div>
  </header>
);
