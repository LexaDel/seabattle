import type { FC, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Typography } from '@/shared/ui';

import './AuthLayout.scss';

interface AuthLayoutProps {
  children: ReactNode;
  onBack: () => void;
}

export const AuthLayout: FC<AuthLayoutProps> = ({ children, onBack }) => {
  const t = useTranslation();

  return (
    <section className="auth-screen">
      <div className="auth-screen__layout">
        <aside className="auth-screen__aside" aria-hidden="true">
          <div className="auth-screen__brand">
            <span className="auth-screen__brand-icon">⚓</span>
            <Typography as="p" variant="h2" className="auth-screen__brand-title">
              {t('app.brand')}
            </Typography>
            <Typography variant="body" color="secondary" className="auth-screen__brand-text">
              {t('auth.layout.promo')}
            </Typography>
          </div>
        </aside>

        <div className="auth-screen__content">
          <div className="auth-screen-card">
            <div className="auth-screen-header">
              <Typography variant="caption" color="muted">
                {t('auth.layout.account')}
              </Typography>
              <Button size="small" onClick={onBack}>
                {t('common.backHome')}
              </Button>
            </div>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
};
