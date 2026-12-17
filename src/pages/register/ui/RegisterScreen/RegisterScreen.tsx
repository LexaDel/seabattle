import type { FC } from 'react';

import { useState } from 'react';

import { Button } from '@/shared/ui/Button';

import { AuthLayout, AuthNotice, AuthRegisterForm } from '../../../../features/auth';

interface RegisterScreenProps {
  onBack: () => void;
  onLogin: () => void;
}

export const RegisterScreen: FC<RegisterScreenProps> = ({ onBack, onLogin }) => {
  const [registered, setRegistered] = useState(false);

  return (
    <AuthLayout onBack={onBack}>
      {registered ? (
        <AuthNotice
          title="Проверьте почту"
          actions={
            <Button primary onClick={onLogin}>
              Ко входу
            </Button>
          }
        >
          Если регистрация возможна, мы отправили ссылку для подтверждения на указанный email.
        </AuthNotice>
      ) : (
        <AuthRegisterForm onSuccess={() => setRegistered(true)} onLogin={onLogin} />
      )}
    </AuthLayout>
  );
};
