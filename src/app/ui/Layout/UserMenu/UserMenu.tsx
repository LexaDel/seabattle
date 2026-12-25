import type { FC, KeyboardEvent } from 'react';

import { useAuth } from '@/features/auth';
import { useI18n, useTranslation } from '@/shared/i18n';
import { Avatar, Button, Typography } from '@/shared/ui';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { APP_PATHS } from '../../../router';
import { useClickOutside } from '../lib/useClickOutside';

import './UserMenu.scss';

export const UserMenu: FC = () => {
  const t = useTranslation();
  const { preference, setPreference } = useI18n();
  const { user, restoreError, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isServerUnavailable = restoreError !== null;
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
    const firstItem = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"], [role="menuitemradio"]');
    firstItem?.focus();
  }, [isOpen]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

    const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"], [role="menuitemradio"]');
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
        <Button
          size="sm"
          variant="secondary"
          disabled={isServerUnavailable}
          title={isServerUnavailable ? t('server.unavailable') : undefined}
          onClick={() => navigate(APP_PATHS.login)}
        >
          {t('userMenu.login')}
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
      <div className="layout-user__menu layout-user__menu--desktop" ref={menuRef}>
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
          <Typography as="span" variant="small" weight="medium" color="inherit" className="layout-user__name">
            {user.displayName}
          </Typography>
        </Button>
        {isOpen && (
          <div
            className="layout-user__dropdown"
            role="menu"
            aria-label={t('userMenu.label')}
            onKeyDown={handleMenuKeyDown}
          >
            <div className="layout-user__menu-group" aria-label={t('language.label')}>
              <Typography as="span" variant="caption" color="muted" className="layout-user__menu-group-label">
                {t('menu.section.language')}
              </Typography>
              <div className="layout-user__lang-options">
                {(['system', 'ru', 'en'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`layout-user__menu-item layout-user__menu-item--option${preference === value ? ' is-active' : ''}`}
                    role="menuitemradio"
                    aria-checked={preference === value}
                    onClick={() => setPreference(value)}
                  >
                    <Typography as="span" variant="caption" color="inherit">
                      {t(`language.${value}`)}
                    </Typography>
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="layout-user__menu-item" role="menuitem" onClick={handleProfileClick}>
              <Typography as="span" variant="caption" color="inherit">
                {t('userMenu.profile')}
              </Typography>
            </button>
            <button type="button" className="layout-user__menu-item" role="menuitem" onClick={handleLogoutClick}>
              <Typography as="span" variant="caption" color="inherit">
                {t('userMenu.logout')}
              </Typography>
            </button>
          </div>
        )}
      </div>

      <div className="layout-user__mobile-actions" aria-label={t('menu.section.profile')}>
        <button type="button" className="layout-user__mobile-item" onClick={handleProfileClick}>
          <Typography as="span" variant="small" color="inherit">
            {t('userMenu.profile')}
          </Typography>
        </button>
        <button type="button" className="layout-user__mobile-item" onClick={handleLogoutClick}>
          <Typography as="span" variant="small" color="inherit">
            {t('userMenu.logout')}
          </Typography>
        </button>
      </div>
    </div>
  );
};
