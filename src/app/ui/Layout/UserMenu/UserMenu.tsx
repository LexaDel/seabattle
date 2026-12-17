import type { FC } from 'react';

import { Button } from '@/shared/ui/Button';
import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useAuth } from '../../../../features/auth';
import { APP_PATHS } from '../../../router';
import { useClickOutside } from '../lib/useClickOutside';

import './UserMenu.scss';

export const UserMenu: FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isAuthPage = location.pathname === APP_PATHS.login || location.pathname === APP_PATHS.signin;

  useClickOutside({
    ref: menuRef,
    isActive: isOpen,
    onClose: () => setIsOpen(false),
  });

  if (user === null) {
    if (isAuthPage) {
      return null;
    }

    return (
      <div className="layout-user">
        <Button size="small" onClick={() => navigate(APP_PATHS.login)}>
          Войти
        </Button>
      </div>
    );
  }

  const handleProfileClick = () => {
    setIsOpen(false);
    navigate(APP_PATHS.profile);
  };

  const handleLogoutClick = () => {
    setIsOpen(false);
    void logout();
  };

  return (
    <div className="layout-user">
      <div className="layout-user-menu" ref={menuRef}>
        <Button
          size="small"
          className="layout-user-trigger"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          {user.displayName}
        </Button>
        {isOpen && (
          <div className="layout-user-dropdown" role="menu" aria-label="Меню пользователя">
            <Button className="layout-user-menu-item" role="menuitem" onClick={handleProfileClick}>
              Профиль
            </Button>
            <Button className="layout-user-menu-item" role="menuitem" onClick={handleLogoutClick}>
              Выйти
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
