import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Icon, Typography } from '@/shared/ui';

interface MobileMenuHeaderProps {
  onClose: () => void;
}

export const MobileMenuHeader: FC<MobileMenuHeaderProps> = ({ onClose }) => {
  const t = useTranslation();

  return (
    <header className="mobile-menu__header">
      <div className="mobile-menu__brand">
        <span className="mobile-menu__brand-icon" aria-hidden="true">
          <Icon name="anchor" />
        </span>
        <Typography as="span" variant="h3" weight="bold" className="mobile-menu__brand-text">
          {t('app.brand')}
        </Typography>
      </div>
      <button type="button" className="mobile-menu__close" aria-label={t('menu.close')} onClick={onClose}>
        <Icon name="close" />
      </button>
    </header>
  );
};
