import type { FC, ReactNode } from 'react';

import { getAuthErrorMessage } from '@/features/auth';
import { useTranslation, type MessageKey } from '@/shared/i18n';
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
  restoreError?: MessageKey | null;
  onModeSelect: (mode: LocalGameMode) => void;
  onResendVerification: () => Promise<void>;
  onRetryRestore: () => Promise<void>;
}

type ResendState = 'idle' | 'sending' | 'sent' | 'error';

export const HomeScreen: FC<HomeScreenProps> = ({ user, onModeSelect, onResendVerification }) => {
  const t = useTranslation();
  const [resendState, setResendState] = useState<ResendState>('idle');
  const [resendMessage, setResendMessage] = useState<MessageKey | null>(null);
  const modeOptions = useGameModeOptions();

  const onlineAvailable = user?.emailVerified === true;

  const handleResendVerification = async () => {
    setResendState('sending');
    setResendMessage(null);

    try {
      await onResendVerification();
      setResendState('sent');
      setResendMessage('home.banner.sent');
    } catch (error) {
      setResendState('error');
      setResendMessage(getAuthErrorMessage(error));
    }
  };

  return (
    <div className="home">
      <div className="home-main">
        {user !== null && !user.emailVerified && (
          <Alert variant="warning" className="home-banner">
            <Typography as="span" color="inherit">
              {t('home.banner.verifyEmail')}
            </Typography>
            <Button
              size="small"
              disabled={resendState === 'sending'}
              onClick={() => {
                void handleResendVerification();
              }}
            >
              {resendState === 'sending' ? t('home.banner.sending') : t('home.banner.resend')}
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
                {t(resendMessage)}
              </Typography>
            )}
          </Alert>
        )}
        <PageHeader title={t('home.title')} subtitle={t('home.subtitle')} />

        <nav className="home-menu" aria-label={t('home.nav.label')}>
          {modeOptions.map(({ mode, title, description, badge, onlineOnly, icon }) => {
            const disabled = onlineOnly && !onlineAvailable;
            const hint = disabled
              ? user === null
                ? t('home.mode.hint.loginRequired')
                : t('home.mode.hint.verificationRequired')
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
