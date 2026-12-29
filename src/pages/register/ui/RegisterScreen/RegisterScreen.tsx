import type { FC } from 'react';

import { AuthLayout, AuthRegisterForm } from '@/features/auth';
import { AuthNotice } from '@/features/auth/ui/AuthNotice';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import { useState } from 'react';

interface RegisterScreenProps {
  onBack: () => void;
  onLogin: () => void;
}

export const RegisterScreen: FC<RegisterScreenProps> = ({ onBack, onLogin }) => {
  const t = useTranslation();
  const [registered, setRegistered] = useState(false);
  const handleSuccess = () => {
    setRegistered(true);
  };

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
        <AuthRegisterForm onSuccess={handleSuccess} onLogin={onLogin} />
      )}
    </AuthLayout>
  );
};
