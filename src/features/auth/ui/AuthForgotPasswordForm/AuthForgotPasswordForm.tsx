import type { FC, FormEvent } from 'react';

import { useTranslation } from '@/shared/i18n';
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
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const emailError = validateEmail(email, t);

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
      setError(getAuthErrorMessage(submitError, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthForm
      title={t('auth.forgot.title')}
      subtitle={t('auth.forgot.subtitle')}
      onSubmit={handleSubmit}
      error={error}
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
        onChange={(event) => setEmail(event.target.value)}
      />
    </AuthForm>
  );
};
