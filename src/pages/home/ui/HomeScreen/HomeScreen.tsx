import type { FC } from 'react';

import { getAuthErrorMessage } from '@/features/auth';
import { Button, PageHeader } from '@/shared/ui';
import { useState } from 'react';

import './HomeScreen.scss';

export interface HomeUser {
  displayName: string;
  emailVerified: boolean;
}

interface HomeScreenProps {
  user: HomeUser | null;
  restoreError?: string | null;
  onLocalGame: () => void;
  onResendVerification: () => Promise<void>;
  onRetryRestore: () => Promise<void>;
  onOnlineGame?: () => void;
}

type ResendState = 'idle' | 'sending' | 'sent' | 'error';

export const HomeScreen: FC<HomeScreenProps> = ({
  user,
  restoreError = null,
  onLocalGame,
  onResendVerification,
  onRetryRestore,
  onOnlineGame,
}) => {
  const [resendState, setResendState] = useState<ResendState>('idle');
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const onlineAvailable = user?.emailVerified === true;
  const unavailableHint = user === null ? 'Войдите в аккаунт' : 'Подтвердите email';
  const onlineHintId = 'home-online-hint';

  const handleResendVerification = async () => {
    setResendState('sending');
    setResendMessage(null);

    try {
      await onResendVerification();
      setResendState('sent');
      setResendMessage('Письмо отправлено. Проверьте почту.');
    } catch (error) {
      setResendState('error');
      setResendMessage(getAuthErrorMessage(error));
    }
  };

  return (
    <div className="home">
      <div className="home-main">
        {restoreError !== null && (
          <div className="home-banner home-banner-error" role="alert">
            <span>{restoreError}</span>
            <Button
              size="small"
              onClick={() => {
                void onRetryRestore();
              }}
            >
              Повторить
            </Button>
          </div>
        )}

        {user !== null && !user.emailVerified && (
          <div className="home-banner home-banner-warning">
            <span>Подтвердите email, чтобы открыть сетевую игру и профиль.</span>
            <Button
              size="small"
              disabled={resendState === 'sending'}
              onClick={() => {
                void handleResendVerification();
              }}
            >
              {resendState === 'sending' ? 'Отправляем…' : 'Отправить письмо ещё раз'}
            </Button>
            {resendMessage !== null && (
              <span
                className={resendState === 'error' ? 'home-banner-error-text' : 'home-banner-success-text'}
                role={resendState === 'error' ? 'alert' : 'status'}
              >
                {resendMessage}
              </span>
            )}
          </div>
        )}
        <PageHeader title="Играть" subtitle="Играйте локально или сразитесь с другим игроком по сети." />

        <nav className="home-menu" aria-label="Главное меню">
          <button type="button" className="home-card" onClick={onLocalGame}>
            <span className="home-card-title">Локальная игра</span>
            <span className="home-card-description">
              Один или два игрока на этом устройстве, либо против компьютера.
            </span>
          </button>

          <button
            type="button"
            className="home-card"
            disabled={!onlineAvailable}
            aria-describedby={onlineAvailable ? undefined : onlineHintId}
            onClick={onOnlineGame}
          >
            <span className="home-card-title">Играть по сети</span>
            <span className="home-card-description">Создайте комнату или войдите по коду.</span>
            {!onlineAvailable && (
              <span className="home-card-hint" id={onlineHintId}>
                {unavailableHint}
              </span>
            )}
          </button>
        </nav>
      </div>
    </div>
  );
};
