import type { FC } from 'react';

import { useEffect, useState } from 'react';

import { Button } from '@/shared/ui/Button';

import { useVerifyEmailMutation } from '../../api/useVerifyEmailMutation';
import { getAuthErrorMessage } from '../../model/errors';
import { useAuth } from '../../model/useAuth';
import { AuthNotice } from '../AuthNotice';

interface AuthVerifyEmailProps {
  token: string;
  onLogin: () => void;
}

type VerifyStatus = 'loading' | 'success' | 'error';

export const AuthVerifyEmail: FC<AuthVerifyEmailProps> = ({ token, onLogin }) => {
  const { refreshUser } = useAuth();
  const { mutateAsync: verify } = useVerifyEmailMutation();
  const hasToken = token.trim().length > 0;
  const [status, setStatus] = useState<VerifyStatus>(() => (hasToken ? 'loading' : 'error'));
  const [error, setError] = useState<string | null>(() => (hasToken ? null : 'В ссылке нет токена подтверждения.'));

  useEffect(() => {
    if (!hasToken) {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        await verify(token);

        try {
          await refreshUser();
        } catch {
          // Verification succeeded even if the current session could not be refreshed.
        }

        if (!cancelled) {
          setStatus('success');
        }
      } catch (verifyError) {
        if (!cancelled) {
          setStatus('error');
          setError(getAuthErrorMessage(verifyError));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hasToken, refreshUser, token, verify]);

  if (status === 'loading') {
    return <AuthNotice title="Подтверждение email">Подтверждаем email…</AuthNotice>;
  }

  if (status === 'success') {
    return <AuthNotice title="Email подтверждён">Теперь доступны сетевая игра, профиль и статистика.</AuthNotice>;
  }

  return (
    <AuthNotice
      title="Не удалось подтвердить email"
      tone="error"
      actions={
        <Button primary onClick={onLogin}>
          Войти
        </Button>
      }
    >
      {error}
    </AuthNotice>
  );
};
