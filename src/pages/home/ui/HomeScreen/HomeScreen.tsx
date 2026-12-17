import type { FC } from 'react';

import { useState } from 'react';

import { getAuthErrorMessage } from '../../../../features/auth';

import './HomeScreen.scss';

export interface HomeUser {
  displayName: string;
  emailVerified: boolean;
}

interface HomeScreenProps {
  user: HomeUser | null;
  restoreError?: string | null;
  onLocalGame: () => void;
  onAuth: () => void;
  onLogout: () => void;
  onResendVerification: () => Promise<void>;
  onRetryRestore: () => Promise<void>;
  onOnlineGame?: () => void;
  onProfile?: () => void;
}

type ResendState = 'idle' | 'sending' | 'sent' | 'error';

export const HomeScreen: FC<HomeScreenProps> = ({
  user,
  restoreError = null,
  onLocalGame,
  onAuth,
  onLogout,
  onResendVerification,
  onRetryRestore,
  onOnlineGame,
  onProfile,
}) => {
  const [resendState, setResendState] = useState<ResendState>('idle');
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const onlineAvailable = user?.emailVerified === true;
  const unavailableHint = user === null ? 'Войдите в аккаунт' : 'Подтвердите email';
  const onlineHintId = 'home-online-hint';
  const profileHintId = 'home-profile-hint';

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
      <header className="home-header">
        <div className="home-brand">
          <p className="home-eyebrow">Онлайн-морской бой</p>
          <h1 className="home-title">Морской бой</h1>
        </div>
        <div className="home-session">
          <span className="home-session-label">{user === null ? 'Гость' : user.displayName}</span>
          {user === null ? (
            <button type="button" className="home-auth" onClick={onAuth}>
              Войти / Зарегистрироваться
            </button>
          ) : (
            <button type="button" className="home-logout" onClick={onLogout}>
              Выйти
            </button>
          )}
        </div>
      </header>

      <main className="home-main">
        {restoreError !== null && (
          <div className="home-banner home-banner-error" role="alert">
            <span>{restoreError}</span>
            <button
              type="button"
              className="home-banner-button"
              onClick={() => {
                void onRetryRestore();
              }}
            >
              Повторить
            </button>
          </div>
        )}

        {user !== null && !user.emailVerified && (
          <div className="home-banner home-banner-warning">
            <span>Подтвердите email, чтобы открыть сетевую игру и профиль.</span>
            <button
              type="button"
              className="home-banner-button"
              disabled={resendState === 'sending'}
              onClick={() => {
                void handleResendVerification();
              }}
            >
              {resendState === 'sending' ? 'Отправляем…' : 'Отправить письмо ещё раз'}
            </button>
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

        <p className="home-lead">Играйте локально или сразитесь с другим игроком по сети.</p>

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

          <button
            type="button"
            className="home-card"
            disabled={!onlineAvailable}
            aria-describedby={onlineAvailable ? undefined : profileHintId}
            onClick={onProfile}
          >
            <span className="home-card-title">Профиль</span>
            <span className="home-card-description">Победы, поражения и процент побед.</span>
            {!onlineAvailable && (
              <span className="home-card-hint" id={profileHintId}>
                {unavailableHint}
              </span>
            )}
          </button>
        </nav>
      </main>
    </div>
  );
};
