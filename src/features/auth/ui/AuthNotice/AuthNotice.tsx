import type { FC, ReactNode } from 'react';

import '../AuthForm/AuthForm.scss';

interface AuthNoticeProps {
  title: string;
  tone?: 'default' | 'error';
  actions?: ReactNode;
  children: ReactNode;
}

export const AuthNotice: FC<AuthNoticeProps> = ({ title, tone = 'default', actions, children }) => {
  return (
    <section className="auth-form" aria-live="polite">
      <h2 className="auth-form-title">{title}</h2>
      <p
        className={tone === 'error' ? 'auth-form-error' : 'auth-form-text'}
        role={tone === 'error' ? 'alert' : undefined}
      >
        {children}
      </p>
      {actions !== undefined && <div className="auth-form-actions">{actions}</div>}
    </section>
  );
};
