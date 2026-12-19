import type { FC, ReactNode } from 'react';

import { Typography } from '@/shared/ui';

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
      <Typography as="h2" variant="h2" className="auth-form-title">
        {title}
      </Typography>
      <Typography
        variant="body"
        color={tone === 'error' ? 'inherit' : 'primary'}
        className={tone === 'error' ? 'auth-form-error' : undefined}
        role={tone === 'error' ? 'alert' : undefined}
      >
        {children}
      </Typography>
      {actions !== undefined && <div className="auth-form-actions">{actions}</div>}
    </section>
  );
};
