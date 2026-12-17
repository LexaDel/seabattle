import type { FC } from 'react';

import { useState } from 'react';

import {
  AuthForgotPasswordForm,
  AuthLayout,
  AuthLoginForm,
  AuthModal,
  AuthNotice,
  AuthResetPasswordForm,
  AuthVerifyEmail,
} from '../../../../features/auth';

export type AuthScreenMode = 'login' | 'forgot-password' | 'reset-password' | 'verify-email';

interface AuthScreenProps {
  onBack: () => void;
  onRegister: () => void;
  initialMode?: AuthScreenMode;
  token?: string;
}

type AuthView =
  | { name: 'login' }
  | { name: 'forgot-password' }
  | { name: 'forgot-sent' }
  | { name: 'reset-password'; token: string }
  | { name: 'reset-done' }
  | { name: 'verify-email'; token: string };

function createInitialView(mode: AuthScreenMode, token: string): AuthView {
  if (mode === 'verify-email') {
    return { name: 'verify-email', token };
  }

  if (mode === 'reset-password') {
    return { name: 'reset-password', token };
  }

  if (mode === 'forgot-password') {
    return { name: 'forgot-password' };
  }

  return { name: 'login' };
}

export const AuthScreen: FC<AuthScreenProps> = ({ onBack, onRegister, initialMode = 'login', token = '' }) => {
  const [view, setView] = useState<AuthView>(() => createInitialView(initialMode, token));

  const goToLogin = () => {
    setView({ name: 'login' });
  };

  const renderModal = () => {
    switch (view.name) {
      case 'forgot-password':
        return (
          <AuthModal label="Восстановление пароля" onClose={goToLogin}>
            <AuthForgotPasswordForm onSuccess={() => setView({ name: 'forgot-sent' })} onLogin={goToLogin} />
          </AuthModal>
        );
      case 'forgot-sent':
        return (
          <AuthModal label="Письмо отправлено" onClose={goToLogin}>
            <AuthNotice
              title="Письмо отправлено"
              actions={
                <button type="button" className="auth-form-submit" onClick={goToLogin}>
                  Ко входу
                </button>
              }
            >
              Если аккаунт с таким email существует, мы отправили ссылку для сброса пароля.
            </AuthNotice>
          </AuthModal>
        );
      case 'reset-password':
        return (
          <AuthModal
            label={view.token.trim().length === 0 ? 'Не удалось сбросить пароль' : 'Новый пароль'}
            onClose={goToLogin}
          >
            {view.token.trim().length === 0 ? (
              <AuthNotice
                title="Не удалось сбросить пароль"
                tone="error"
                actions={
                  <button type="button" className="auth-form-submit" onClick={goToLogin}>
                    Ко входу
                  </button>
                }
              >
                В ссылке нет токена для сброса пароля.
              </AuthNotice>
            ) : (
              <AuthResetPasswordForm
                token={view.token}
                onSuccess={() => setView({ name: 'reset-done' })}
                onLogin={goToLogin}
              />
            )}
          </AuthModal>
        );
      case 'reset-done':
        return (
          <AuthModal label="Пароль обновлён" onClose={goToLogin}>
            <AuthNotice
              title="Пароль обновлён"
              actions={
                <button type="button" className="auth-form-submit" onClick={goToLogin}>
                  Войти
                </button>
              }
            >
              Теперь войдите в аккаунт с новым паролем.
            </AuthNotice>
          </AuthModal>
        );
      default:
        return null;
    }
  };

  return (
    <AuthLayout onBack={onBack}>
      {view.name === 'verify-email' ? (
        <AuthVerifyEmail token={view.token} onLogin={goToLogin} />
      ) : (
        <AuthLoginForm
          onSuccess={onBack}
          onRegister={onRegister}
          onForgotPassword={() => setView({ name: 'forgot-password' })}
        />
      )}
      {renderModal()}
    </AuthLayout>
  );
};
