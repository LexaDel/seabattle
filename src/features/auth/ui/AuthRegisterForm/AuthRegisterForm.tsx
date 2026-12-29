import type { ChangeEvent, FC, FormEvent } from 'react';

import { useTranslation, type MessageKey } from '@/shared/i18n';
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
  const [error, setError] = useState<MessageKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateDisplayName(displayName) ?? validateEmail(email) ?? validatePassword(password);

    if (validationError !== null) {
      setError(validationError);
      return;
    }

    if (password !== confirmPassword) {
      setError('auth.validation.passwordMismatch');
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
      setError(getAuthErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisplayNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setDisplayName(event.target.value);
  };

  const handleEmailChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
  };

  const handlePasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
  };

  const handleConfirmPasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setConfirmPassword(event.target.value);
  };

  return (
    <AuthForm
      title={t('auth.register.title')}
      subtitle={t('auth.register.subtitle')}
      onSubmit={handleSubmit}
      error={error === null ? null : t(error)}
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
        onChange={handleDisplayNameChange}
      />

      <Input
        label={t('auth.field.email')}
        type="email"
        name="email"
        autoComplete="email"
        value={email}
        onChange={handleEmailChange}
      />

      <PasswordInput
        label={t('auth.field.password')}
        name="password"
        autoComplete="new-password"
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
