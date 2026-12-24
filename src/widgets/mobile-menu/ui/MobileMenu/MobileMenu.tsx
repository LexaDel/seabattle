import type { FC } from 'react';

import { useI18n, useTranslation } from '@/shared/i18n';
import { Avatar, Typography } from '@/shared/ui';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router';

import './MobileMenu.scss';

export interface MobileMenuUser {
  displayName: string;
  email?: string;
}

export interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  homePath: string;
  profilePath: string;
  loginPath: string;
  isAuthPage: boolean;
  isServerUnavailable?: boolean;
  user: MobileMenuUser | null;
  theme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark') => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
}

type SectionKey = 'play' | 'settings' | 'profile' | 'theme' | 'language';

export const MobileMenu: FC<MobileMenuProps> = ({
  isOpen,
  onClose,
  homePath,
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
  const { preference, setPreference } = useI18n();
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    play: true,
    settings: true,
    profile: true,
    theme: true,
    language: true,
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const toggleSection = (key: SectionKey) => {
    setOpenSections((state) => ({ ...state, [key]: !state[key] }));
  };

  if (!isOpen) {
    return null;
  }

  const initials = user?.displayName.trim().slice(0, 1).toUpperCase() || 'U';

  return (
    <div className="mobile-menu mobile-menu--open">
      <div className="mobile-menu__overlay" onClick={onClose} aria-hidden="true" />
      <aside
        className="mobile-menu__panel"
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label={t('menu.title')}
      >
        <header className="mobile-menu__header">
          <div className="mobile-menu__brand">
            <span className="mobile-menu__anchor" aria-hidden="true">
              ⚓
            </span>
            <Typography as="span" variant="h3" weight="bold" className="mobile-menu__brand-text">
              {t('app.brand')}
            </Typography>
          </div>
          <button type="button" className="mobile-menu__close" aria-label={t('menu.close')} onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="mobile-menu__body">
          <div className={`mm-section ${openSections.play ? 'mm-section--open' : ''}`}>
            <button type="button" className="mm-section__header" onClick={() => toggleSection('play')}>
              <span className="mm-section__icon" aria-hidden="true">
                🎮
              </span>
              <span className="mm-section__label">{t('menu.section.play')}</span>
              <span className="mm-section__chevron" aria-hidden="true">
                ▾
              </span>
            </button>
            <div className="mm-section__children">
              <NavLink
                to={homePath}
                end
                className={({ isActive }) => `mm-item${isActive ? ' mm-item--active' : ''}`}
                onClick={onClose}
              >
                {t('menu.play')}
              </NavLink>
            </div>
          </div>

          <div className={`mm-section ${openSections.settings ? 'mm-section--open' : ''}`}>
            <button type="button" className="mm-section__header" onClick={() => toggleSection('settings')}>
              <span className="mm-section__icon" aria-hidden="true">
                ⚙️
              </span>
              <span className="mm-section__label">{t('menu.section.settings')}</span>
              <span className="mm-section__chevron" aria-hidden="true">
                ▾
              </span>
            </button>
            <div className="mm-section__children">
              {user ? (
                <div className={`mm-section ${openSections.profile ? 'mm-section--open' : ''}`}>
                  <button type="button" className="mm-section__header" onClick={() => toggleSection('profile')}>
                    <span className="mm-section__icon" aria-hidden="true">
                      👤
                    </span>
                    <span className="mm-section__label">{t('menu.section.profile')}</span>
                    <span className="mm-section__chevron" aria-hidden="true">
                      ▾
                    </span>
                  </button>
                  <div className="mm-section__children">
                    <div className="mm-profile-card">
                      <Avatar size="lg" className="mm-profile-card__avatar" aria-hidden="true">
                        {initials}
                      </Avatar>
                      <div>
                        <Typography as="div" variant="small" weight="medium" className="mm-profile-card__name">
                          {user.displayName}
                        </Typography>
                        {user.email ? (
                          <Typography as="div" variant="caption" color="muted" className="mm-profile-card__email">
                            {user.email}
                          </Typography>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="mm-item"
                      onClick={() => {
                        onNavigate(profilePath);
                        onClose();
                      }}
                    >
                      {t('menu.profile.open')}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className={`mm-section ${openSections.theme ? 'mm-section--open' : ''}`}>
                <button type="button" className="mm-section__header" onClick={() => toggleSection('theme')}>
                  <span className="mm-section__icon" aria-hidden="true">
                    🎨
                  </span>
                  <span className="mm-section__label">{t('menu.section.theme')}</span>
                  <span className="mm-section__chevron" aria-hidden="true">
                    ▾
                  </span>
                </button>
                <div className="mm-section__children">
                  <div className="mm-theme-switcher">
                    <button
                      type="button"
                      className={theme === 'dark' ? 'is-active' : undefined}
                      onClick={() => onThemeChange('dark')}
                    >
                      {t('theme.dark')}
                    </button>
                    <button
                      type="button"
                      className={theme === 'light' ? 'is-active' : undefined}
                      onClick={() => onThemeChange('light')}
                    >
                      {t('theme.light')}
                    </button>
                  </div>
                </div>
              </div>

              <div className={`mm-section ${openSections.language ? 'mm-section--open' : ''}`}>
                <button type="button" className="mm-section__header" onClick={() => toggleSection('language')}>
                  <span className="mm-section__icon" aria-hidden="true">
                    🌐
                  </span>
                  <span className="mm-section__label">{t('menu.section.language')}</span>
                  <span className="mm-section__chevron" aria-hidden="true">
                    ▾
                  </span>
                </button>
                <div className="mm-section__children">
                  <div className="mm-theme-switcher" aria-label={t('language.label')}>
                    <button
                      type="button"
                      className={preference === 'system' ? 'is-active' : undefined}
                      onClick={() => setPreference('system')}
                    >
                      {t('language.system')}
                    </button>
                    <button
                      type="button"
                      className={preference === 'ru' ? 'is-active' : undefined}
                      onClick={() => setPreference('ru')}
                    >
                      {t('language.ru')}
                    </button>
                    <button
                      type="button"
                      className={preference === 'en' ? 'is-active' : undefined}
                      onClick={() => setPreference('en')}
                    >
                      {t('language.en')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {!user && !isAuthPage ? (
            <div className="mm-section">
              <button
                type="button"
                className="mm-section__header"
                disabled={isServerUnavailable}
                title={isServerUnavailable ? t('server.unavailable') : undefined}
                onClick={() => {
                  onNavigate(loginPath);
                  onClose();
                }}
              >
                <span className="mm-section__icon" aria-hidden="true">
                  →
                </span>
                <span className="mm-section__label">{t('menu.login')}</span>
                <span className="mm-section__chevron" aria-hidden="true">
                  ›
                </span>
              </button>
            </div>
          ) : null}

          {user ? (
            <div className="mm-section">
              <button
                type="button"
                className="mm-section__header"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
              >
                <span className="mm-section__icon" aria-hidden="true">
                  ←
                </span>
                <span className="mm-section__label">{t('menu.logout')}</span>
                <span className="mm-section__chevron" aria-hidden="true">
                  ›
                </span>
              </button>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
};
