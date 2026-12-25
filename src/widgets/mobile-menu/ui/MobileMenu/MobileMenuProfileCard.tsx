import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Avatar, Icon, Typography } from '@/shared/ui';

interface MobileMenuProfileCardProps {
  displayName: string;
  email?: string;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export const MobileMenuProfileCard: FC<MobileMenuProfileCardProps> = ({
  displayName,
  email,
  onOpenProfile,
  onLogout,
}) => {
  const t = useTranslation();

  return (
    <div className="mobile-menu-profile">
      <button
        type="button"
        className="mobile-menu-profile__main"
        aria-label={t('menu.profile.open')}
        onClick={onOpenProfile}
      >
        <Avatar size="lg" className="mobile-menu-profile__avatar" aria-hidden="true" name={displayName} />
        <div className="mobile-menu-profile__info">
          <Typography as="div" variant="small" weight="medium" className="mobile-menu-profile__name">
            {displayName}
          </Typography>
          {email ? (
            <Typography as="div" variant="caption" color="muted" className="mobile-menu-profile__email">
              {email}
            </Typography>
          ) : null}
        </div>
      </button>
      <button
        type="button"
        className="mobile-menu-profile__logout"
        aria-label={t('menu.logout')}
        title={t('menu.logout')}
        onClick={onLogout}
      >
        <Icon name="logout" size="sm" />
      </button>
    </div>
  );
};
