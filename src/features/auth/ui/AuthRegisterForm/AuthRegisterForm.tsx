import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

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
      <Input
        label="Имя игрока"
        type="text"
        name="displayName"
        autoComplete="nickname"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
      />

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
