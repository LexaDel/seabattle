import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

import type { FC, FormEvent } from 'react';

import { useState } from 'react';

import { getAuthErrorMessage } from '../../model/errors';
import { useAuth } from '../../model/useAuth';
import { validateEmail } from '../../model/validation';
import { AuthForm } from '../AuthForm';

interface AuthLoginFormProps {
  onSuccess: () => void;
  onRegister: () => void;
  onForgotPassword: () => void;
}

export const AuthLoginForm: FC<AuthLoginFormProps> = ({ onSuccess, onRegister, onForgotPassword }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const emailError = validateEmail(email);

    if (emailError !== null) {
      setError(emailError);
      return;
    }

    if (password.length === 0) {
      setError('Введите пароль');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await login({ email: email.trim(), password });
      onSuccess();
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthForm
      title="Вход"
      subtitle="Войдите, чтобы играть по сети и видеть статистику."
      onSubmit={handleSubmit}
      error={error}
      submitting={submitting}
      submitLabel="Войти"
      submittingLabel="Входим…"
      links={
        <>
          <Button variant="link" onClick={onForgotPassword}>
            Забыли пароль?
          </Button>
          <Button variant="link" onClick={onRegister}>
            Зарегистрироваться
          </Button>
        </>
      }
    >
      <Input
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />

      <Input
        label="Пароль"
        type="password"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </AuthForm>
  );
};
