import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

import type { FC, FormEvent } from 'react';

import { useState } from 'react';

import { useResetPasswordMutation } from '../../api/useResetPasswordMutation';
import { getAuthErrorMessage } from '../../model/errors';
import { useAuth } from '../../model/useAuth';
import { validatePassword } from '../../model/validation';
import { AuthForm } from '../AuthForm';

interface AuthResetPasswordFormProps {
  token: string;
  onSuccess: () => void;
  onLogin: () => void;
}

export const AuthResetPasswordForm: FC<AuthResetPasswordFormProps> = ({ token, onSuccess, onLogin }) => {
  const { clearSession } = useAuth();
  const { mutateAsync: savePassword } = useResetPasswordMutation(token);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const passwordError = validatePassword(password);

    if (passwordError !== null) {
      setError(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setError('Пароли не совпадают');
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

  return (
    <AuthForm
      title="Новый пароль"
      subtitle="Придумайте новый пароль для входа в аккаунт."
      onSubmit={handleSubmit}
      error={error}
      submitting={submitting}
      submitLabel="Сохранить пароль"
      submittingLabel="Сохраняем…"
      links={
        <Button variant="link" onClick={onLogin}>
          Ко входу
        </Button>
      }
    >
      <Input
        label="Новый пароль"
        type="password"
        name="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <Input
        label="Повторите пароль"
        type="password"
        name="confirmPassword"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
      />

      <p className="auth-form-hint">Не короче 8 символов: заглавная и строчная буквы, цифра и специальный символ.</p>
    </AuthForm>
  );
};
