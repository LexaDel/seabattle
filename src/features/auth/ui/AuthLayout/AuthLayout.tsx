import type { FC, ReactNode } from 'react';

import { Button, Typography } from '@/shared/ui';

import './AuthLayout.scss';

interface AuthLayoutProps {
  children: ReactNode;
  onBack: () => void;
}

export const AuthLayout: FC<AuthLayoutProps> = ({ children, onBack }) => (
  <section className="auth-screen">
    <div className="auth-screen-card">
      <div className="auth-screen-header">
        <Typography variant="caption" color="muted">
          Аккаунт
        </Typography>
        <Button size="small" onClick={onBack}>
          ← На главную
        </Button>
      </div>
      {children}
    </div>
  </section>
);
