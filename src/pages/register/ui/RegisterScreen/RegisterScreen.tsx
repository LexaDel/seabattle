import type { FC } from 'react';

import { useState } from 'react';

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
            <button type="button" className="auth-form-submit" onClick={onLogin}>
              Ко входу
            </button>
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
