import type { FC, KeyboardEvent } from 'react';

import { useAuth } from '@/features/auth';
import { Avatar, Button } from '@/shared/ui';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { APP_PATHS } from '../../../router';
import { useClickOutside } from '../lib/useClickOutside';

import './UserMenu.scss';

export const UserMenu: FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isAuthPage =
    location.pathname === APP_PATHS.login ||
    location.pathname === APP_PATHS.signin ||
    location.pathname === APP_PATHS.verifyEmail ||
    location.pathname === APP_PATHS.resetPassword ||
    location.pathname === APP_PATHS.legacyAuth ||
    location.pathname === APP_PATHS.legacyRegister ||
    location.pathname === APP_PATHS.legacyForgotPassword;

  useClickOutside({
    ref: menuRef,
    isActive: isOpen,
    onClose: () => setIsOpen(false),
  });

  const closeMenu = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return;
    const firstItem = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
    firstItem?.focus();
  }, [isOpen]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

    const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    if (!items || items.length === 0) return;

    event.preventDefault();
    const currentIndex = Array.from(items).indexOf(document.activeElement as HTMLButtonElement);
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const nextIndex = currentIndex < 0 ? 0 : (currentIndex + direction + items.length) % items.length;
    items[nextIndex]?.focus();
  };

  if (user === null) {
    if (isAuthPage) {
      return null;
    }

    return (
      <div className="layout-user">
        <Button size="sm" variant="secondary" onClick={() => navigate(APP_PATHS.login)}>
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

  const initials = user.displayName.trim().slice(0, 1).toUpperCase() || 'U';

  return (
    <div className="layout-user">
      <div className="layout-user__menu" ref={menuRef}>
        <Button
          ref={triggerRef}
          size="sm"
          variant="secondary"
          className="layout-user__trigger"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' && !isOpen) {
              event.preventDefault();
              setIsOpen(true);
            }
          }}
        >
          <Avatar size="sm" className="layout-user__avatar" aria-hidden="true">
            {initials}
          </Avatar>
          <span className="layout-user__name">{user.displayName}</span>
        </Button>
        {isOpen && (
          <div
            className="layout-user__dropdown"
            role="menu"
            aria-label="Меню пользователя"
            onKeyDown={handleMenuKeyDown}
          >
            <button type="button" className="layout-user__menu-item" role="menuitem" onClick={handleProfileClick}>
              Профиль
            </button>
            <button type="button" className="layout-user__menu-item" role="menuitem" onClick={handleLogoutClick}>
              Выйти
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
