import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import { useEffect, useState } from 'react';

import { useVerifyEmailMutation } from '../../api';
import { getAuthErrorMessage, useAuth } from '../../model';
import { AuthNotice } from '../AuthNotice';

interface AuthVerifyEmailProps {
  token: string;
  onLogin: () => void;
}

type VerifyStatus = 'loading' | 'success' | 'error';

export const AuthVerifyEmail: FC<AuthVerifyEmailProps> = ({ token, onLogin }) => {
  const t = useTranslation();
  const { refreshUser } = useAuth();
  const { mutateAsync: verify } = useVerifyEmailMutation();
  const hasToken = token.trim().length > 0;
  const [status, setStatus] = useState<VerifyStatus>(() => (hasToken ? 'loading' : 'error'));
  const [error, setError] = useState<string | null>(() => (hasToken ? null : t('auth.verify.errorNoToken')));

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
          setError(getAuthErrorMessage(verifyError, t));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hasToken, refreshUser, token, verify]);

  if (status === 'loading') {
    return <AuthNotice title={t('auth.verify.loadingTitle')}>{t('auth.verify.loadingText')}</AuthNotice>;
  }

  if (status === 'success') {
    return <AuthNotice title={t('auth.verify.successTitle')}>{t('auth.verify.successText')}</AuthNotice>;
  }

  return (
    <AuthNotice
      title={t('auth.verify.errorTitle')}
      tone="error"
      actions={
        <Button primary onClick={onLogin}>
          {t('auth.verify.login')}
        </Button>
      }
    >
      {error}
    </AuthNotice>
  );
};
