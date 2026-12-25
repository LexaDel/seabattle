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
  const [rawError, setRawError] = useState<unknown>(() => (hasToken ? null : new Error('missing-token')));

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
          setRawError(verifyError);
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

  const errorMessage =
    rawError instanceof Error && rawError.message === 'missing-token'
      ? t('auth.verify.errorNoToken')
      : t(getAuthErrorMessage(rawError));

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
      {errorMessage}
    </AuthNotice>
  );
};
