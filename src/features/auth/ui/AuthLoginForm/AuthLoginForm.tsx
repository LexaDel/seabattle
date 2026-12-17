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
          <button type="button" className="auth-form-link" onClick={onForgotPassword}>
            Забыли пароль?
          </button>
          <button type="button" className="auth-form-link" onClick={onRegister}>
            Зарегистрироваться
          </button>
        </>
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

      <label className="auth-field">
        <span className="auth-field-label">Пароль</span>
        <input
          className="auth-field-input"
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
    </AuthForm>
  );
};
