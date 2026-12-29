import type { FC } from 'react';

import {
  AuthForgotPasswordForm,
  AuthLayout,
  AuthLoginForm,
  AuthModal,
  AuthNotice,
  AuthResetPasswordForm,
  AuthVerifyEmail,
} from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import { useState } from 'react';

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
  const t = useTranslation();
  const [view, setView] = useState<AuthView>(() => createInitialView(initialMode, token));

  const goToLogin = () => {
    setView({ name: 'login' });
  };

  const handleForgotPassword = () => {
    setView({ name: 'forgot-password' });
  };

  const handleForgotSent = () => {
    setView({ name: 'forgot-sent' });
  };

  const handleResetDone = () => {
    setView({ name: 'reset-done' });
  };

  const renderModal = () => {
    switch (view.name) {
      case 'forgot-password':
        return (
          <AuthModal label={t('auth.forgot.title')} onClose={goToLogin}>
            <AuthForgotPasswordForm onSuccess={handleForgotSent} onLogin={goToLogin} />
          </AuthModal>
        );
      case 'forgot-sent':
        return (
          <AuthModal label={t('auth.forgot.sentTitle')} onClose={goToLogin}>
            <AuthNotice
              title={t('auth.forgot.sentTitle')}
              actions={
                <Button primary onClick={goToLogin}>
                  {t('auth.forgot.backToLogin')}
                </Button>
              }
            >
              {t('auth.forgot.sentText')}
            </AuthNotice>
          </AuthModal>
        );
      case 'reset-password':
        return (
          <AuthModal
            label={view.token.trim().length === 0 ? t('auth.reset.invalidTitle') : t('auth.reset.title')}
            onClose={goToLogin}
          >
            {view.token.trim().length === 0 ? (
              <AuthNotice
                title={t('auth.reset.invalidTitle')}
                tone="error"
                actions={
                  <Button primary onClick={goToLogin}>
                    {t('auth.reset.backToLogin')}
                  </Button>
                }
              >
                {t('auth.reset.invalidText')}
              </AuthNotice>
            ) : (
              <AuthResetPasswordForm token={view.token} onSuccess={handleResetDone} onLogin={goToLogin} />
            )}
          </AuthModal>
        );
      case 'reset-done':
        return (
          <AuthModal label={t('auth.reset.doneTitle')} onClose={goToLogin}>
            <AuthNotice
              title={t('auth.reset.doneTitle')}
              actions={
                <Button primary onClick={goToLogin}>
                  {t('auth.verify.login')}
                </Button>
              }
            >
              {t('auth.reset.doneText')}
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
        <AuthLoginForm onSuccess={onBack} onRegister={onRegister} onForgotPassword={handleForgotPassword} />
      )}
      {renderModal()}
    </AuthLayout>
  );
};
