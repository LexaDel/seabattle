import type { ChangeEvent, FC, FormEvent } from 'react';

import { useTranslation, type MessageKey } from '@/shared/i18n';
import { Button, PasswordInput, Typography } from '@/shared/ui';
import { useState } from 'react';

import { useResetPasswordMutation } from '../../api';
import { getAuthErrorMessage, useAuth, validatePassword } from '../../model';
import { AuthForm } from '../AuthForm';

interface AuthResetPasswordFormProps {
  token: string;
  onSuccess: () => void;
  onLogin: () => void;
}

export const AuthResetPasswordForm: FC<AuthResetPasswordFormProps> = ({ token, onSuccess, onLogin }) => {
  const t = useTranslation();
  const { clearSession } = useAuth();
  const { mutateAsync: savePassword } = useResetPasswordMutation(token);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const passwordError = validatePassword(password);

    if (passwordError !== null) {
      setError(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setError('auth.validation.passwordMismatch');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await savePassword(password);
      clearSession();
      onSuccess();
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  };

  const handleConfirmPasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setConfirmPassword(event.target.value);
  };

  return (
    <AuthForm
      title={t('auth.reset.title')}
      subtitle={t('auth.reset.subtitle')}
      onSubmit={handleSubmit}
      error={error === null ? null : t(error)}
      submitting={submitting}
      submitLabel={t('auth.reset.submit')}
      submittingLabel={t('auth.reset.submitting')}
      links={
        <Button variant="link" onClick={onLogin}>
          {t('auth.reset.backToLogin')}
        </Button>
      }
    >
      <PasswordInput
        label={t('auth.field.passwordNew')}
        name="password"
        autoComplete="new-password"
        autoFocus
        value={password}
        onChange={handlePasswordChange}
      />

      <PasswordInput
        label={t('auth.field.passwordConfirm')}
        name="confirmPassword"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={handleConfirmPasswordChange}
      />

      <Typography variant="caption">{t('auth.hint.password')}</Typography>
    </AuthForm>
  );
};
