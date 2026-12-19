import type { FC, FormEvent } from 'react';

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
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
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
      await login({ email: email.trim(), password, rememberMe });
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
        autoFocus
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />

      <PasswordInput
        label="Пароль"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <Checkbox
        label="Запомнить меня"
        name="rememberMe"
        checked={rememberMe}
        onChange={(event) => setRememberMe(event.target.checked)}
      />
    </AuthForm>
  );
};
