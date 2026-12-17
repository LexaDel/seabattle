import { Button } from '@/shared/ui/Button';

import type { FC, FormEvent } from 'react';

import { useState } from 'react';

import { useRegisterMutation } from '../../api/useRegisterMutation';
import { getAuthErrorMessage } from '../../model/errors';
import { normalizeDisplayName, validateDisplayName, validateEmail, validatePassword } from '../../model/validation';
import { AuthForm } from '../AuthForm';

interface AuthRegisterFormProps {
  onSuccess: () => void;
  onLogin: () => void;
}

export const AuthRegisterForm: FC<AuthRegisterFormProps> = ({ onSuccess, onLogin }) => {
  const { mutateAsync: registerAccount } = useRegisterMutation();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateDisplayName(displayName) ?? validateEmail(email) ?? validatePassword(password);

    if (validationError !== null) {
      setError(validationError);
      return;
    }

    if (password !== confirmPassword) {
      setError('Пароли не совпадают');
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

  return (
    <AuthForm
      title="Регистрация"
      subtitle="Создайте аккаунт, чтобы играть по сети и видеть статистику."
      onSubmit={handleSubmit}
      error={error}
      submitting={submitting}
      submitLabel="Зарегистрироваться"
      submittingLabel="Регистрируем…"
      links={
        <Button variant="link" onClick={onLogin}>
          Уже есть аккаунт? Войти
        </Button>
      }
    >
      <label className="auth-field">
        <span className="auth-field-label">Имя игрока</span>
        <input
          className="auth-field-input"
          type="text"
          name="displayName"
          autoComplete="nickname"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </label>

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
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>

      <label className="auth-field">
        <span className="auth-field-label">Повторите пароль</span>
        <input
          className="auth-field-input"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
      </label>

      <p className="auth-form-hint">Не короче 8 символов: заглавная и строчная буквы, цифра и специальный символ.</p>
    </AuthForm>
  );
};
