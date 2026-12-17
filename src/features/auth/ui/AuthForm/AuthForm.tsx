import type { FC, FormEvent, ReactNode } from 'react';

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
      <h2 className="auth-form-title">{title}</h2>
      <p className="auth-form-subtitle">{subtitle}</p>

      {children}

      {error !== null && (
        <p className="auth-form-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="auth-form-submit" disabled={submitting}>
        {submitting ? submittingLabel : submitLabel}
      </button>

      {links !== undefined && <div className="auth-form-links">{links}</div>}
    </form>
  );
};
