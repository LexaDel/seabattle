import type { FC } from 'react';

import { useAuth } from '@/features/auth';
import { useNavigate } from 'react-router';

import type { LocalGameMode } from '../../../../pages/local-game/model';

import { LOCAL_GAME_MODE } from '../../../../pages/local-game/model';
import { LazyHomePage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const HomeRoute: FC = () => {
  const { user, restoreError, resendVerification, retryRestore } = useAuth();
  const navigate = useNavigate();

  const handleModeSelect = (mode: LocalGameMode) => {
    if (mode === LOCAL_GAME_MODE.ONLINE) {
      navigate(APP_PATHS.onlineLobby);
      return;
    }

    navigate(APP_PATHS.localGame, { state: { mode } });
  };

  return (
    <LazyHomePage
      user={user === null ? null : { displayName: user.displayName, emailVerified: user.emailVerified }}
      restoreError={restoreError}
      onModeSelect={handleModeSelect}
      onResendVerification={resendVerification}
      onRetryRestore={retryRestore}
    />
  );
};
