import type { ChangeEvent, FC, FormEvent } from 'react';

import { useTranslation, type MessageKey } from '@/shared/i18n';
import { Button, Checkbox, Input, PasswordInput } from '@/shared/ui';
import { useState } from 'react';

import { getAuthErrorMessage, useAuth, validateEmail } from '../../model';
import { AuthForm } from '../AuthForm';

interface AuthLoginFormProps {
  onSuccess: () => void;
  onRegister: () => void;
  onForgotPassword: () => void;
}

export const AuthLoginForm: FC<AuthLoginFormProps> = ({ onSuccess, onRegister, onForgotPassword }) => {
  const t = useTranslation();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<MessageKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const emailError = validateEmail(email);

    if (emailError !== null) {
      setError(emailError);
      return;
    }

    if (password.length === 0) {
      setError('auth.validation.passwordRequired');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await login({ email: email.trim(), password, rememberMe });
      onSuccess();
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
  };

  const handlePasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  };

  const handleRememberMeChange = (event: ChangeEvent<HTMLInputElement>) => {
    setRememberMe(event.target.checked);
  };

  return (
    <AuthForm
      title={t('auth.login.title')}
      subtitle={t('auth.login.subtitle')}
      onSubmit={handleSubmit}
      error={error === null ? null : t(error)}
      submitting={submitting}
      submitLabel={t('auth.login.submit')}
      submittingLabel={t('auth.login.submitting')}
      links={
        <>
          <Button variant="link" onClick={onForgotPassword}>
            {t('auth.login.forgot')}
          </Button>
          <Button variant="link" onClick={onRegister}>
            {t('auth.login.register')}
          </Button>
        </>
      }
    >
      <Input
        label={t('auth.field.email')}
        type="email"
        name="email"
        autoComplete="email"
        autoFocus
        value={email}
        onChange={handleEmailChange}
      />

      <PasswordInput
        label={t('auth.field.password')}
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={handlePasswordChange}
      />

      <Checkbox
        label={t('auth.field.rememberMe')}
        name="rememberMe"
        checked={rememberMe}
        onChange={handleRememberMeChange}
      />
    </AuthForm>
  );
};
