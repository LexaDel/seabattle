import type { FC } from 'react';
import { useState } from 'react';

import { useTranslation } from '@/shared/i18n';
import { AuthLayout, AuthRegisterForm } from '@/features/auth';
import { AuthNotice } from '@/features/auth/ui/AuthNotice';
import { Button } from '@/shared/ui';

interface RegisterScreenProps {
  onBack: () => void;
  onLogin: () => void;
}

export const RegisterScreen: FC<RegisterScreenProps> = ({ onBack, onLogin }) => {
  const t = useTranslation();
  const [registered, setRegistered] = useState(false);

  return (
    <AuthLayout onBack={onBack}>
      {registered ? (
        <AuthNotice
          title={t('auth.register.checkEmailTitle')}
          actions={
            <Button primary onClick={onLogin}>
              {t('auth.register.toLogin')}
            </Button>
          }
        >
          {t('auth.register.checkEmailText')}
        </AuthNotice>
      ) : (
        <AuthRegisterForm onSuccess={() => setRegistered(true)} onLogin={onLogin} />
      )}
    </AuthLayout>
  );
};