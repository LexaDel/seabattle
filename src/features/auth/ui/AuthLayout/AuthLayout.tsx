import type { FC, ReactNode } from 'react';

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
        <button type="button" className="auth-screen-back" onClick={onBack}>
          ← На главную
        </button>
      </div>
      {children}
    </div>
  </section>
);
