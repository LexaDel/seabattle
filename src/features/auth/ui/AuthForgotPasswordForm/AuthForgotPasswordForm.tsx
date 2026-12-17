import { Button } from '@/shared/ui/Button';

import type { FC, FormEvent } from 'react';

import { useState } from 'react';

import { useForgotPasswordMutation } from '../../api/useForgotPasswordMutation';
import { getAuthErrorMessage } from '../../model/errors';
import { validateEmail } from '../../model/validation';
import { AuthForm } from '../AuthForm';

interface AuthForgotPasswordFormProps {
  onSuccess: () => void;
  onLogin: () => void;
}

export const AuthForgotPasswordForm: FC<AuthForgotPasswordFormProps> = ({ onSuccess, onLogin }) => {
  const { mutateAsync: sendResetLink } = useForgotPasswordMutation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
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

  return (
    <AuthForm
      title="Восстановление пароля"
      subtitle="Пришлём ссылку для сброса пароля на вашу почту."
      onSubmit={handleSubmit}
      error={error}
      submitting={submitting}
      submitLabel="Отправить ссылку"
      submittingLabel="Отправляем…"
      links={
        <Button variant="link" onClick={onLogin}>
          Ко входу
        </Button>
      }
    >
      <label className="auth-field">
        <span className="auth-field-label">Email</span>
        <input
          className="auth-field-input"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
    </AuthForm>
  );
};
