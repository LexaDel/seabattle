import type { FC, ReactNode } from 'react';

import { Button } from '@/shared/ui/Button';

import './AuthLayout.scss';

interface AuthLayoutProps {
  children: ReactNode;
  onBack: () => void;
}

export const AuthLayout: FC<AuthLayoutProps> = ({ children, onBack }) => (
  <section className="auth-screen">
    <div className="auth-screen-card">
      <div className="auth-screen-header">
        <p className="auth-screen-eyebrow">Аккаунт</p>
        <Button size="small" onClick={onBack}>
          ← На главную
        </Button>
      </div>
      {children}
    </div>
  </section>
);
