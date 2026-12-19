import type { FC, FormEvent, ReactNode } from 'react';

import { Button, Typography } from '@/shared/ui';

import './AuthForm.scss';

interface AuthFormProps {
  title: string;
  subtitle: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  error: string | null;
  submitting: boolean;
  submitLabel: string;
  submittingLabel: string;
  links?: ReactNode;
  children: ReactNode;
}

export const AuthForm: FC<AuthFormProps> = ({
  title,
  subtitle,
  onSubmit,
  error,
  submitting,
  submitLabel,
  submittingLabel,
  links,
  children,
}) => {
  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      <Typography as="h2" variant="h2" className="auth-form-title">
        {title}
      </Typography>
      <Typography variant="body" className="auth-form-subtitle">
        {subtitle}
      </Typography>

      {children}

      {error !== null && (
        <Typography variant="small" color="inherit" className="auth-form-error" role="alert">
          {error}
        </Typography>
      )}

      <Button primary type="submit" disabled={submitting}>
        {submitting ? submittingLabel : submitLabel}
      </Button>

      {links !== undefined && <div className="auth-form-links">{links}</div>}
    </form>
  );
};
