import type { FC, FormEvent } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button, Input, PasswordInput, Typography } from '@/shared/ui';
import { useState } from 'react';

import { useRegisterMutation } from '../../api';
import {
  getAuthErrorMessage,
  normalizeDisplayName,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from '../../model';
import { AuthForm } from '../AuthForm';

interface AuthRegisterFormProps {
  onSuccess: () => void;
  onLogin: () => void;
}

export const AuthRegisterForm: FC<AuthRegisterFormProps> = ({ onSuccess, onLogin }) => {
  const t = useTranslation();
  const { mutateAsync: registerAccount } = useRegisterMutation();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError =
      validateDisplayName(displayName, t) ?? validateEmail(email, t) ?? validatePassword(password, t);

    if (validationError !== null) {
      setError(validationError);
      return;
    }

    if (password !== confirmPassword) {
      setError(t('auth.validation.passwordMismatch'));
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await registerAccount({
        displayName: normalizeDisplayName(displayName),
        email: email.trim(),
        password,
      });
      onSuccess();
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthForm
      title={t('auth.register.title')}
      subtitle={t('auth.register.subtitle')}
      onSubmit={handleSubmit}
      error={error}
      submitting={submitting}
      submitLabel={t('auth.register.submit')}
      submittingLabel={t('auth.register.submitting')}
      links={
        <Button variant="link" onClick={onLogin}>
          {t('auth.register.haveAccount')}
        </Button>
      }
    >
      <Input
        label={t('auth.field.displayName')}
        type="text"
        name="displayName"
        autoComplete="nickname"
        autoFocus
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
      />

      <Input
        label={t('auth.field.email')}
        type="email"
        name="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />

      <PasswordInput
        label={t('auth.field.password')}
        name="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <PasswordInput
        label={t('auth.field.passwordConfirm')}
        name="confirmPassword"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
      />

      <Typography variant="caption">{t('auth.hint.password')}</Typography>
    </AuthForm>
  );
};
