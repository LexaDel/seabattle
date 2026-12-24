import type { FC, ReactNode } from 'react';
import { useTranslation } from '@/shared/i18n';

import { getAuthErrorMessage } from '@/features/auth';
import { Alert, Button, ModeCard, PageHeader, Typography } from '@/shared/ui';
import { useState } from 'react';

import type { LocalGameMode } from '../../../local-game/model';

import { useGameModeOptions } from './useGameModeOptions';

import './HomeScreen.scss';

export interface HomeUser {
  displayName: string;
  emailVerified: boolean;
}

interface HomeScreenProps {
  user: HomeUser | null;
  restoreError?: string | null;
  onModeSelect: (mode: LocalGameMode) => void;
  onResendVerification: () => Promise<void>;
  onRetryRestore: () => Promise<void>;
}

type ResendState = 'idle' | 'sending' | 'sent' | 'error';

export const HomeScreen: FC<HomeScreenProps> = ({ user, onModeSelect, onResendVerification }) => {
  const t = useTranslation();
  const [resendState, setResendState] = useState<ResendState>('idle');
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const modeOptions = useGameModeOptions();

  const onlineAvailable = user?.emailVerified === true;

  const handleResendVerification = async () => {
    setResendState('sending');
    setResendMessage(null);

    try {
      await onResendVerification();
      setResendState('sent');
      setResendMessage('Письмо отправлено. Проверьте почту.');
    } catch (error) {
      setResendState('error');
      setResendMessage(getAuthErrorMessage(error, t));
    }
  };

  return (
    <div className="home">
      <div className="home-main">
        {user !== null && !user.emailVerified && (
          <Alert variant="warning" className="home-banner">
            <Typography as="span" color="inherit">
              Подтвердите email, чтобы открыть сетевую игру и профиль.
            </Typography>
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
              <Typography
                as="span"
                variant="small"
                weight="regular"
                color="inherit"
                className={resendState === 'error' ? 'home-banner-error-text' : 'home-banner-success-text'}
                role={resendState === 'error' ? 'alert' : 'status'}
              >
                {resendMessage}
              </Typography>
            )}
          </Alert>
        )}
        <PageHeader title="Играть" subtitle="Выберите режим и расставьте корабли." />

        <nav className="home-menu" aria-label="Главное меню">
          {modeOptions.map(({ mode, title, description, badge, onlineOnly, icon }) => {
            const disabled = onlineOnly && !onlineAvailable;
            const hint = disabled
              ? user === null
                ? 'Доступно после входа в аккаунт'
                : 'Подтвердите email для онлайн-игры'
              : undefined;

            return (
              <ModeCard
                key={mode}
                value={mode}
                title={title}
                description={buildDescription(description, hint)}
                icon={icon}
                badge={badge}
                disabled={disabled}
                onChoose={(value) => onModeSelect(value as LocalGameMode)}
              />
            );
          })}
        </nav>
      </div>
    </div>
  );
};

function buildDescription(description: string, hint: string | undefined): ReactNode {
  if (!hint) {
    return description;
  }

  return (
    <>
      {description}
      <Typography as="span" variant="caption" className="home-card-hint">
        {hint}
      </Typography>
    </>
  );
}
