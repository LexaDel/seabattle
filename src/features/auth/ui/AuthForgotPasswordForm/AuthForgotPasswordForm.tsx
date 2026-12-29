import type { ChangeEvent, FC, FormEvent } from 'react';

import { useTranslation, type MessageKey } from '@/shared/i18n';
import { Button, Input } from '@/shared/ui';
import { useState } from 'react';

import { useForgotPasswordMutation } from '../../api';
import { getAuthErrorMessage, validateEmail } from '../../model';
import { AuthForm } from '../AuthForm';

interface AuthForgotPasswordFormProps {
  onSuccess: () => void;
  onLogin: () => void;
}

export const AuthForgotPasswordForm: FC<AuthForgotPasswordFormProps> = ({ onSuccess, onLogin }) => {
  const t = useTranslation();
  const { mutateAsync: sendResetLink } = useForgotPasswordMutation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const emailError = validateEmail(email);

    if (emailError !== null) {
      setError(emailError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await sendResetLink(email.trim());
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

  return (
    <AuthForm
      title={t('auth.forgot.title')}
      subtitle={t('auth.forgot.subtitle')}
      onSubmit={handleSubmit}
      error={error === null ? null : t(error)}
      submitting={submitting}
      submitLabel={t('auth.forgot.submit')}
      submittingLabel={t('auth.forgot.submitting')}
      links={
        <Button variant="link" onClick={onLogin}>
          {t('auth.forgot.backToLogin')}
        </Button>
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
    </AuthForm>
  );
};
